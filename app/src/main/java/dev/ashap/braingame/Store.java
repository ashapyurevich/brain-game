package dev.ashap.braingame;

import android.app.Activity;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Collections;
import java.util.List;
import java.util.function.Consumer;

/**
 * Google Play Billing for one-time cosmetic sets. The page never sees money:
 * it gets the price string Play formats in the player's own currency, and the
 * list of owned products. Every event goes to window.storeEvent(json).
 */
final class Store implements PurchasesUpdatedListener {
    static final String SHORE_SET = "shore_set";

    private final Activity activity;
    private final Consumer<JSONObject> send;
    private final BillingClient client;
    private ProductDetails details;

    Store(Activity activity, Consumer<JSONObject> send) {
        this.activity = activity;
        this.send = send;
        client = BillingClient.newBuilder(activity)
                .setListener(this)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
    }

    private void connected(Runnable then, Runnable failed) {
        if (client.isReady()) { then.run(); return; }
        client.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) then.run();
                else failed.run();
            }

            @Override
            public void onBillingServiceDisconnected() {
                // The next call reconnects.
            }
        });
    }

    void query(String productId) {
        if (!SHORE_SET.equals(productId)) return;
        connected(() -> {
            QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                    .setProductList(Collections.singletonList(QueryProductDetailsParams.Product.newBuilder()
                            .setProductId(SHORE_SET)
                            .setProductType(BillingClient.ProductType.INAPP)
                            .build()))
                    .build();
            client.queryProductDetailsAsync(params, (result, list) -> {
                ProductDetails found = null;
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null) {
                    for (ProductDetails d : list) if (SHORE_SET.equals(d.getProductId())) found = d;
                }
                details = found;
                ProductDetails.OneTimePurchaseOfferDetails offer = found == null ? null : found.getOneTimePurchaseOfferDetails();
                if (offer == null) products(false, null, "not-found");
                else products(true, offer.getFormattedPrice(), null);
            });
            restore();
        }, () -> products(false, null, "unavailable"));
    }

    void buy(String productId) {
        if (!SHORE_SET.equals(productId) || details == null) {
            purchase("error", null);
            return;
        }
        connected(() -> activity.runOnUiThread(() -> {
            BillingFlowParams params = BillingFlowParams.newBuilder()
                    .setProductDetailsParamsList(Collections.singletonList(
                            BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(details).build()))
                    .build();
            BillingResult result = client.launchBillingFlow(activity, params);
            if (result.getResponseCode() == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) restore();
            else if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) purchase("error", null);
        }), () -> purchase("error", null));
    }

    /** Sends the full list of owned sets. A refunded set is simply missing from it. */
    void restore() {
        connected(() -> client.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (result, purchases) -> {
                    if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) return;
                    JSONArray ids = new JSONArray();
                    for (Purchase p : purchases) {
                        if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED && p.getProducts().contains(SHORE_SET)) {
                            ids.put(SHORE_SET);
                            acknowledge(p);
                        }
                    }
                    try {
                        send.accept(new JSONObject().put("type", "owned").put("ids", ids));
                    } catch (JSONException ignored) {
                        // Plain strings only.
                    }
                }), () -> { });
    }

    @Override
    public void onPurchasesUpdated(BillingResult result, List<Purchase> purchases) {
        int code = result.getResponseCode();
        if (code == BillingClient.BillingResponseCode.USER_CANCELED) { purchase("cancelled", null); return; }
        if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) { restore(); return; }
        if (code != BillingClient.BillingResponseCode.OK || purchases == null) { purchase("error", null); return; }
        for (Purchase p : purchases) {
            if (!p.getProducts().contains(SHORE_SET)) continue;
            if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) purchase("pending", null);
            else if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                acknowledge(p);
                purchase("purchased", p.getPurchaseToken());
            }
        }
    }

    // Play refunds a purchase that is not acknowledged within three days.
    private void acknowledge(Purchase p) {
        if (p.isAcknowledged()) return;
        client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder()
                .setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
    }

    private void products(boolean available, String price, String reason) {
        try {
            JSONObject e = new JSONObject().put("type", "products").put("provider", "play").put("available", available);
            if (price != null) e.put("price", price);
            if (reason != null) e.put("reason", reason);
            send.accept(e);
        } catch (JSONException ignored) {
            // Plain strings only.
        }
    }

    private void purchase(String status, String token) {
        try {
            JSONObject e = new JSONObject().put("type", "purchase").put("status", status);
            if (token != null) e.put("token", token);
            send.accept(e);
        } catch (JSONException ignored) {
            // Plain strings only.
        }
    }

    void close() {
        client.endConnection();
    }
}
