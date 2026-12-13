# Файлы для ashap.dev

Ссылки вызова имеют вид `https://ashap.dev/brain/#КОД`. Код стоит после `#`, поэтому сервер его не получает и ничего не хранит.

| Файл | Куда положить |
| --- | --- |
| `brain/index.html` | `https://ashap.dev/brain/` — страница для тех, у кого нет приложения: показывает код |
| `.well-known/assetlinks.json` | `https://ashap.dev/.well-known/assetlinks.json` — чтобы Android открывал ссылку сразу в игре |

Перед загрузкой `assetlinks.json` замени отпечаток на SHA-256 ключа подписи релизной сборки:

```bash
keytool -list -v -keystore путь/к/release.keystore -alias имя_ключа
```

Если приложение распространяется через Google Play с подписью Google, отпечаток берётся в Play Console: «Целостность приложения» → «Подпись приложения».

Отладочная сборка (`dev.ashap.braingame.debug`) проверку не пройдёт; ссылки в ней откроются после выбора приложения в системном окне.
