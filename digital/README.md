# Цифровая версия (прототип и VST)

Зачем: **слышать и крутить эффект до пайки**, проверять алгоритм и звук, и потом
перенести в настоящий VST. Все три варианта используют **одну и ту же схему обработки**,
что и аналоговый дизайн:

```
IN ├─ dry ─────────────────────────────► (+) ─► LEVEL ─► OUT
   └─ delay(fb, LPF) ─► fuzz ─► MIX ────► (+)
      (fuzz стоит ТОЛЬКО на повторах задержки)
```

## 1) Web‑Audio прототип — слушать прямо сейчас
Файлы: `digital/web/index.html`, `digital/web/app.js`.

Запуск:
- Быстро: открой `digital/web/index.html` в браузере (демо‑луп и файлы работают).
- С микрофоном/гитарой (нужен secure context):
  ```
  cd digital/web
  python -m http.server 8000
  ```
  затем открой http://localhost:8000

Возможности: ручки **TIME, FEEDBACK, FUZZ, MIX, LEVEL**, источники (demo‑риф, файл,
микрофон), **Bypass**, **запись** результата (webm). Реалтайм.

## 2) Faust `.dsp` → VST3 / AU
Исходник эффекта: `digital/faust/delay_of_the_moss.dsp`. TIME задаётся в
миллисекундах (30–600 мс); задержка использует дробную интерполяцию, чтобы
поддерживать точную длительность на разных частотах дискретизации.

- Установить Faust, JUCE и C++ toolchain (на Windows — Visual Studio Build Tools).
- Из папки `digital/faust` сгенерировать JUCE-проект:
  `faust2juce -jucemodulesdir "<путь-к-JUCE>/modules" delay_of_the_moss.dsp`.
  Faust создаст проект `digital/faust/delay_of_the_moss`; соберите в нём цель VST3
  командами:
  ```
  cmake -S delay_of_the_moss -B delay_of_the_moss/build -DJUCE_DIR="<папка JUCE>"
  cmake --build delay_of_the_moss/build --config Release
  ```
  В текущем Faust используется `faust2juce`, а не отдельная команда `faust2vst3`.
- Без установки: открой файл в **Faust Web IDE** (faustide.grame.fr) → Export → VST/AU/Web.
- Собранный локально Windows x64 VST3: `digital/faust/dist/delay_of_the_moss.vst3`.
  Бинарник не включён в Git: перед его распространением нужно решить вопрос лицензии JUCE.
  Для установки локальной сборки скопируй пакет в системную папку VST3 и пересканируй плагины в DAW.

## 3) Python офлайн‑рендерер (stdlib, без numpy)
Файл: `digital/python/delay_of_the_moss.py`.

```
python delay_of_the_moss.py in.wav out.wav --time .3 --fb .45 --fuzz .5 --mix .5 --level .8
python delay_of_the_moss.py          # без аргументов: сгенерит demo_in.wav и demo_out.wav
```
Полезно для A/B по WAV и проверки поведения алгоритма (эхо, клиппинг фузза).

## DSP‑модель (общая для всех трёх)
| Аналог | Цифра |
|---|---|
| PT2399 задержка | дробная линия задержки, TIME 30–600 мс |
| PT2399 полоса/шум | LPF 7 кГц (+ HP 40 Гц для DC) |
| FEEDBACK | усиление в петле 0–0.9 |
| Fuzz Face | асимметричный tanh‑клип (чётные гармоники), drive = 1+fuzz²·40 |
| MIX (dry/wet) | wet = fuzz(echo)·MIX, dry = 1 (фузз только на повторах) |
| LEVEL | общий гейн |

## Чем цифра отличается от аналога (для понимания)
- PT2399 в цифре — чистая задержка; реальный чип шумит, ограничен по ВЧ и «плывёт».
  Для реализма можно добавить лёгкий bit‑reduce/шум в петлю (спросите — добавлю).
- Fuzz Face в цифре — упрощённый клип; для точности можно сделать модель на BJT
  (или использовать уже готовую SPICE‑модель для валидации, см. `hardware/spice/`).
- ОУ/рейлы не ограничены; на практике не критично для этих уровней сигнала.

## Roadmap
- [ ] опция «mossy»: fuzz внутри петли ОС (каждый повтор «зарастает»)
- [ ] oversampling фузза (2×/4×) против алиасинга
- [ ] точная модель PT2399 (шум/полоса) в Faust для VST
- [ ] пресеты положения ручек