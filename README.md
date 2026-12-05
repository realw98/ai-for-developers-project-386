# Календарь звонков


[![hexlet-check](https://github.com/realw98/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/realw98/ai-for-developers-project-386/actions)

## Как это должно работать.

### Общее описание
Cервис-календарь, где владелец публикует типы встреч, а другой человек выбирает свободное время и бронирует встречу.
Владелец календаря в приложении один и задан заранее. Он заводит типы встреч, у каждого есть название, описание, длительность слота. 
Гость заходит без регистрации, выбирает тип встречи, открывает календарь и записывается (бронирует) на свободный доступный слот времени. Слот длится столько, сколько указано у выбранного типа встречи.
Владелец может просматривать список забронированных слотов и каким типом встречи они заняты.

### Ограничение и детали
В проекте нет авторизации, личных кабинетов и интеграций с внешними календарями.
Время доступное для записи (рабочий день) - от 9:00 до 17:00 по всем дням недели кроме субботы и воскресенья.
Окно записи занимает 14 календарных дней от текущего дня, не включая текущий день и сдвигается с течением времени.
Одно и то же время нельзя занять дважды, даже разными типами встреч.
Следующая встреча может начаться сразу же после окончания предудыщей.
Минимальная допустимая длительность слота - 15 минут, максимальная - длина рабочего дня, шаг - 15 минут.
Удаление типа встречи не удаляет все встречи этого типа, слот времени все равно остается забронированным.


 https://files.hexlet.app/a/2ipc5m



## Стек

Frontend: Typescript, React, Vite, vitest, shadecn/ui.
Backend: Python, flask, SQLAlchemy + Alembic, SQLite.

## Установка

```bash
git clone https://github.com/realw98/ai-for-developers-project-386.git

cd ai-for-developers-project-386

make install
```

This installs the pinned project tools, dependencies, and local Git hooks.

## Quality checks

Run the complete set of checks before finishing a change:

```bash
make check
```

The same command runs in the quality-gates GitHub Actions workflow. Security scans also run weekly.

## Использование

### Development
This will start frontend and backed dev servers in parallel
```bash
make dev
```

OR
run servers separately in different terminals
```bash
make dev-backend

make dev-frontend
```

### Build for production


---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

