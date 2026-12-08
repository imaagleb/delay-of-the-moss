# Delay of the Moss VST3

Готовая сборка для Windows x64 находится в [`dist/delay_of_the_moss.vst3`](dist/delay_of_the_moss.vst3). Для установки скопируйте папку пакета целиком в `C:\Program Files\Common Files\VST3` или добавьте каталог `dist` в пользовательские папки VST3 в DAW.

Плагин использует библиотеки MSVC v14. Если их ещё нет на компьютере, установите [Microsoft Visual C++ Redistributable x64](https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist/#visual-c-v14-redistributable) и пересканируйте плагины в DAW.

## Исходники и сборка

- [`delay_of_the_moss.dsp`](delay_of_the_moss.dsp) — редактируемый исходник обработки сигнала.
- [`vst3/`](vst3/) — сгенерированный Faust 2.95.5 C++ и проект CMake, из которых собран пакет. Из опубликованной копии удалены локальные пути к инструментам.
- [JUCE 8.0.10 с вложенным VST3 SDK](https://github.com/juce-framework/JUCE/archive/refs/tags/8.0.10.zip) — исходники используемой версии фреймворка. CMake получает эту версию автоматически, если не задан `JUCE_DIR`.
- [Faust 2.95.5](https://github.com/grame-cncm/faust/releases/tag/2.95.5) — версия генератора, использованная для получения C++. Для сборки из уже сгенерированного C++ Faust не требуется.

Из корня репозитория, с CMake 3.22+ и Visual Studio 2022 с компонентами C++ и Windows SDK:

```powershell
cmake -S digital/faust/vst3 -B build-vst3 -G "Visual Studio 17 2022" -A x64
cmake --build build-vst3 --config Release --target delay_of_the_moss_VST3
```

Пакет появится в `build-vst3/delay_of_the_moss_artefacts/Release/VST3/`.
Для сборки с локальной копией JUCE 8.0.10 добавьте к первой команде `-DJUCE_DIR="C:/path/to/JUCE"`.

## Лицензии

Плагин как единое произведение распространяется по [GNU AGPLv3](licenses/AGPL-3.0.txt).
JUCE используется по [AGPLv3](licenses/JUCE-8.0.10.md), вложенный Steinberg VST3 SDK — по [GPLv3](licenses/GPL-3.0.txt) согласно [условиям SDK](licenses/Steinberg-VST3-SDK.txt).
В сгенерированном C++ сохранены уведомления Faust об авторских правах, [LGPL 2.1](licenses/LGPL-2.1.txt) и исключении для архитектурных файлов. Это уведомление о лицензии относится к VST3 и его исходникам.
