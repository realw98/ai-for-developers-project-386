# Календарь звонков


[![hexlet-check](https://github.com/realw98/ai-for-developers-project-386/actions/workflows/hexlet-check.yml/badge.svg)](https://github.com/realw98/ai-for-developers-project-386/actions)

[Демо-приложение](https://realw98-calendar-app.onrender.com)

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

### Деплой на Render

Конфигурация Render находится в корневом файле `render.yaml`. 

- Первый деплой запускается при создании сервиса. В дальнейшем автодеплой отключён.

Для ручного деплоя последнего коммита:

1. Откройте сервис в Render Dashboard.
2. Перейдите на вкладку **Deploys**.
3. Выберите **Manual Deploy → Deploy latest commit**.

Сервис использует бесплатный тариф. SQLite хранится на эфемерной файловой системе: данные могут пропасть при деплое, перезапуске или остановке сервиса после простоя. Бесплатный сервис останавливается после 15 минут без запросов; первый запрос после остановки может запускаться около минуты. Порт приложения берётся из переменной `PORT`.

### Render MCP для OpenCode

В `opencode.json` настроен hosted Render MCP. Перед запуском OpenCode задайте API-ключ Render в окружении, не добавляя его в репозиторий:

```bash
export RENDER_API_KEY="your-render-api-key"
opencode
```

Создайте API-ключ в Render Dashboard с нужными правами для вашего workspace. MCP может выполнять операции управления Render, включая запуск деплоев и изменение переменных окружения.

### Тесты

```bash
make test          # unit-тесты frontend и backend
```

Локальный Playwright E2E (Chromium) поднимает backend с изолированной временной SQLite-БД и dev-сервер frontend:

```bash
cd frontend
pnpm test:e2e:install   # один раз, установка браузера
pnpm test:e2e
```

E2E запускается только локально и не входит в CI. Если на портах 5000/5173 уже работают dev-серверы, они будут переиспользованы без изоляции БД.

### Релизы

Релизами управляет [release-please](https://github.com/googleapis/release-please) (`.github/workflows/release-please.yml`). Коммиты следуют [Conventional Commits](docs/agents/git-workflow.md): `feat:` поднимает минорную версию, `fix:` — патченную. При каждом пуше в `main` release-please открывает release PR с обновлением `version.txt` и `CHANGELOG.md`. После merge такого PR автоматически создаётся tag `vX.Y.Z` и GitHub Release. Текущая версия приложения хранится в `version.txt`.

---

<details>
<summary>Автоматические тесты Хекслета</summary>

Тесты запускаются на каждый коммит. За запуск отвечает файл `.github/workflows/hexlet-check.yml` — не удаляйте и не переименовывайте ни его, ни репозиторий.

</details>
