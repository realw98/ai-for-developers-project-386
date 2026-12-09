# Календарь звонков


[![hexlet-check](https://github.com/realw98/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/realw98/ai-for-developers-project-386/actions)

## Как это должно работать.

Cервис-календарь, где владелец публикует типы встреч, а другой человек выбирает свободное время и бронирует встречу.

В проекте есть две условные роли: владелец календаря и гости. Регистрации и авторизации нет. Владелец календаря это один заранее заданный профиль, который по умолчанию используется в админской части. Гость бронирует слоты без создания аккаунта и без входа в систему.

Более детальный сценарий: `docs/scenario.md`


## Стек

Frontend: Typescript, React, Vite, vitest, shadecn/ui.
Backend: Python, flask, SQLAlchemy + Alembic, SQLite.
API спецификация: TypeSpec

Приложение делается в подходе Design First: сначала фиксируем поведение системы и API-контракт, потом реализуем фронтенд и бекенд по нему раздельно. Контракт задаёт границу между частями приложения и остаётся единым источником правды.

## Установка

```bash
git clone https://github.com/realw98/ai-for-developers-project-386.git

cd ai-for-developers-project-386

make install
```

This installs the pinned project tools, dependencies, and local Git hooks.

## Использование

### Development
Эта команда запустит серверы для фронтенда и бэкенда параллельно
```bash
make dev
```

Или через mise и Pitchfork:

```bash
mise run dev
```
ИЛИ
можно запустить серверы раздельно в разных терминалах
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
