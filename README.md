
# delay-of-the-moss

Delay + Fuzz педаль (аналогово-цифровая) в корпусе **1590B**.

Фузз работает **только на повторах задержки**; ручка **MIX (dry/wet)** подмешивает
фуззованные повторы к чистому сигналу. Ручки: **TIME, FEEDBACK, FUZZ, MIX, LEVEL**.

## Документация
- [Дизайн педали и номиналы блоков](docs/DESIGN.md)
- [Список компонентов (BOM)](hardware/BOM.csv)
- [Оценка стоимости платы в Резонит](docs/COST-rezonit.md)
- [Пакет для переноса в KiCad (MCP)](hardware/kicad/IMPORT.md)
- [SPICE модель тракта](hardware/spice/README.md)
- [Цифровой прототип (Web / Faust VST / Python)](digital/README.md)

## Кратко
- Ядро задержки — **PT2399** (питание 5 В через L78L05).
- ОУ — **TL072** (9 В single-supply, виртуальная земля 4.5 В).
- Фузз — **silicon Fuzz Face** (или Bazz Fuss) на «мокром» пути.
- Коммутация — **3PDT** true-bypass + LED.
