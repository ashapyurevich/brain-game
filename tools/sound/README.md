# Звук Brain Game

Весь звук — записи, синтеза в коде нет.

- Музыка `clip-shore`: Tsorthan Grove, «Harmony in the Mists», версия-петля, CC0 —
  https://opengameart.org/content/harmony-in-the-mists
- Остальные сигналы: Versilian Community Sample Library (VCSL), CC0 —
  https://github.com/sgossner/VCSL (калимба Tanzania, ручные колокольчики, щелевой барабан,
  винный бокал, непальский колокольчик, Mark Trees).

Все ноты в пентатонике до-диез мажор (C# D# F G# A#): на ней держится бурдон музыки.

Пересборка: `render.sh <папка VCSL> <выход>` делает клипы, `embed.py <index.html> <выход> <музыка.ogg>`
встраивает их. Музыка: громкость линейно до −18 LUFS, Opus 40 кбит/с.
