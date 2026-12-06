# Календарь звонков


[![hexlet-check](https://github.com/realw98/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/realw98/ai-for-developers-project-386/actions)

## Как это должно работать.

Cервис-календарь, где владелец публикует типы встреч, а другой человек выбирает свободное время и бронирует встречу.

В проекте есть две условные роли: владелец календаря и гости. Регистрации и авторизации нет. Владелец календаря это один заранее заданный профиль, который по умолчанию используется в админской части. Гость бронирует слоты без создания аккаунта и без входа в систему.

Владелец календаря может:

 - Создавать типы встреч. Для каждого типа задаёт название, описание и длительность в минутах.
 - Просматривать страницу предстоящих встреч, где в одном списке показаны бронирования всех типов событий.

Гость:

- Заходит без регистрации
- Может посмотреть страницу с типами встреч, где доступно название, описание и длительность.
- Выбирает тип встречи, открывает календарь и выбирает свободный слот в ближайшие 14 дней. Создаёт бронирование на выбранный слот.

Правило занятости:

- Интервалы двух записей не пересекаются, даже для разных типов событий и одновременных запросов. Например, после брони с 10:00 до 11:00 запись с 10:30 до 11:00 отклоняется. Запись с 11:00 допустима.
- Если гость пытается занять уже занятое время, он видит понятное сообщение о конфликте.
- Слоты формируются только в рабочее время владельца
- Длина слота равна дительности типа встречи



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



TODO

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>

