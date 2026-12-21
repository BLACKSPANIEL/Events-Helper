# Region RP Helper — Application Center

Центр приёма и рассмотрения заявок на должность Event Helper для игровых серверов Region RP.

## Описание

Region RP Helper — полноценный веб-сервис для подачи, рассмотрения и управления заявками на должность Event Helper. Стек: Next.js 14, TypeScript, Tailwind CSS, Supabase. Реализованы система ролей (RBAC), RLS-политики на уровне БД, многошаговые формы заявок, секретные коды для проверки статуса, аудит действий и уведомления.

## Используемые технологии

- Next.js 14.2.35 (App Router)
- React 18.3.1
- TypeScript 5.5
- Tailwind CSS
- Supabase (база данных, аутентификация, RLS)
- Radix UI (компоненты интерфейса)
- Lucide React (иконки)
- Zod (валидация)

## Структура проекта

```
Event Helper/
├── src/
│   ├── app/                    # Страницы Next.js (App Router)
│   │   ├── page.tsx            # Главная страница
│   │   ├── login/              # Вход, регистрация, восстановление пароля
│   │   ├── apply/              # Многошаговая форма подачи заявки
│   │   ├── applications/       # Выбор сервера и список заявок
│   │   ├── application/[id]/   # Просмотр отдельной заявки
│   │   └── dashboard/          # Панель управления (заявки, собеседования, сотрудники, настройки, аудит, роли)
│   ├── components/ui/          # UI-компоненты (radix/shadcn)
│   ├── lib/                    # Утилиты, Supabase клиенты, аутентификация, права доступа
│   ├── services/               # Бизнес-логика (заявки, уведомления, аудит)
│   └── types/                  # TypeScript типы (база данных)
├── supabase/
│   ├── migrations/             # 17 SQL-миграций (таблицы,枚умов)
│   ├── security/               # 13 файлов RLS-политик
│   ├── functions/              # 2 SQL-функции (секретные коды, проверка статуса)
│   ├── indexes.sql             # Индексы базы данных
│   └── docs/                   # Документация (порядок миграций)
├── .env.example                # Шаблон переменных окружения (без значений)
├── .env.local                  # Локальные значения (не коммитится)
├── next.config.js              # Конфигурация Next.js
├── tailwind.config.js          # Конфигурация Tailwind CSS
├── postcss.config.js           # Конфигурация PostCSS
├── tsconfig.json               # Конфигурация TypeScript
├── package.json                # Зависимости и скрипты
├── README.md                   # Этот файл
├── DISCORD_BOT_PLAN.md         # Этап D — план Discord-бота
└── TEST_CASES.md               # Этап E — 23 тест-кейса
```

## Переменные окружения

Скопируйте `.env.example` в `.env.local` и заполните реальными значениями. Реальные ключи НЕ хранятся в репозитории.

| Переменная | Описание | В Vercel | Обязательна |
|------------|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | URL проекта Supabase | Config (Public) | Да |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Анонимный ключ Supabase (браузер) | Config (Public) | Да |
| `SUPABASE_SERVICE_ROLE_KEY` | Сервисный ключ Supabase | Secret (только server-side) | Да |
| `APP_SECRET_SALT` | Соль для хеширования секретных кодов (минимум 16 символов, рекомендуется 32+) | Secret (только server-side) | Да |
| `NEXT_PUBLIC_APP_URL` | Публичный URL приложения (редиректы и ссылки). В Production: `https://events-helper.vercel.app` | Config (Public) | Да |
| `TELEGRAM_BOT_TOKEN` | Токен Telegram бота | Secret (опционально) | Нет |
| `TELEGRAM_CHAT_ID` | ID чата Telegram для уведомлений | Config (опционально) | Нет |
| `DISCORD_*` | Настройки Discord-интеграций (если используются) | Secret (опционально) | Нет |

> После изменения любой переменной `NEXT_PUBLIC_*` требуется **Redeploy** в Vercel: такие значения встраиваются в клиентскую сборку.

## Запуск локально

1. Клонируйте репозиторий и установите зависимости:

```bash
git clone <репозиторий>
cd "Event Helper"
npm install
```

2. Настройте переменные окружения:

```bash
cp .env.example .env.local
```

Заполните `.env.local` реальными значениями (см. таблицу выше).

3. Примените миграции базы данных (см. раздел "Миграции базы данных" ниже).

4. Запустите в режиме разработки:

```bash
npm run dev
```

Приложение будет доступно по адресу `http://localhost:3000`.

### Production-сборка

```bash
npm run build
npm run start
```

### Проверка типов

```bash
npx tsc --noEmit
```

### Lint

```bash
npm run lint
```

## Миграции базы данных

SQL-миграции находятся в `supabase/migrations/`. Применяются вручную через Supabase SQL Editor (Console → SQL Editor) строго по порядку:

### Порядок применения

1. **Миграции таблиц (001–016):**
   - `20240101_001_create_enums.sql` — enum-типы, расширение pgcrypto
   - `20240101_002_create_servers.sql` — игровые серверы (nevsky, baltyisky)
   - `20240101_003_create_application_categories.sql` — категории заявок
   - `20240101_004_create_profiles.sql` — профили пользователей, триггеры
   - `20240101_005_create_application_settings.sql` — настройки набора по серверам
   - `20240101_006_create_applications.sql` — основная таблица заявок, secret_code, public_number
   - `20240101_007_create_application_history.sql` — история смены статусов
   - `20240101_008_create_application_answers.sql` — ответы многошаговой формы
   - `20240101_009_create_application_assignments.sql` — назначения проверяющих
   - `20240101_010_create_application_comments.sql` — внутренние комментарии сотрудников
   - `20240101_011_create_interviews.sql` — собеседования
   - `20240101_012_create_telegram_links.sql` — привязка Telegram
   - `20240101_013_create_notifications.sql` — уведомления
   - `20240101_014_create_audit_logs.sql` — журнал аудита
   - `20240101_015_create_roles_permissions.sql` — роли и права доступа
   - `20240101_016_add_public_number.sql` — public_number NOT NULL, таблица rate_limits

2. **SQL-функции** (после всех таблиц, из `supabase/functions/`):
   - `check_application_status.sql` — RPC проверка статуса по секретному коду
   - `generate_secret_code.sql` — генерация секретного кода и атомарная отправка заявки (`submit_application`)

3. **Безопасность — RLS-политики** (из `supabase/security/`):
   - 13 файлов `rls_*.sql` — политики уровня строк для всех таблиц

4. **Индексы** (из `supabase/indexes.sql`):
   - Индексы для ускорения запросов

### Важные замечания

- **Файл `supabase/docs/20240101_017_discord_links.sql` НЕ применяется** (планируется для Этапа D, требует отдельного согласования и намеренно вынесен из папки `migrations/`).
- SQL из `supabase/migrations/`, `supabase/functions/`, `supabase/security/` и `supabase/indexes.sql` применяется вручную к целевому проекту Supabase через SQL Editor в указанном выше порядке. Для нового окружения выполните все шаги; production-база должна содержать актуальную схему, SQL-функции, RLS-политики и индексы.
- После применения миграций включите RLS: `ALTER TABLE <имя> ENABLE ROW LEVEL SECURITY;` для всех таблиц.
- После применения RLS-политик проверьте их на dev-окружении (см. `TEST_CASES.md`).

## Система ролей

| Роль | Описание | Права |
|------|----------|-------|
| `owner` | Главный куратор | Полный доступ ко всему, включая другие роли |
| `main_admin` | Заместитель ГК | Управление серверами, заявками, ролями (кроме owner) |
| `category_head` | Ивент-админ | Управление заявками своей категории, назначение проверяющих |
| `checker` | Ивент-хелпер | Проверка заявок, проведение собеседований |
| `observer` | Кандидат | Только чтение, без прав на модификацию |

## Статусы заявок

| Статус | Описание |
|--------|----------|
| `draft` | Черновик (не отправлена) |
| `submitted` | Подана, ожидает рассмотрения |
| `under_review` | На проверке у сотрудника |
| `needs_info` | Требуется дополнительная информация |
| `interview_invited` | Приглашение на собеседование |
| `approved` | Одобрена |
| `rejected` | Отклонена |
| `withdrawn` | Отозвана участником |

## Серверы

| Код | Название |
|-----|----------|
| `nevsky` | Невский |
| `baltyisky` | Балтийский |

## Проверка статуса заявки

Административная проверка (вход через `/dashboard`):
- `/applications` — список всех заявок с фильтрацией по серверу и статусу
- `/application/[id]` — детальная просмотр конкретной заявки

Публичная проверка без входа (по секретному коду):
- `POST /api/application/check-status` — проверка статуса заявки по `public_number` и `secret_code`. Возвращает одинаковый пустой ответ для несуществующей заявки и неверного кода (защита от перебора).

## Регламент

Внутренний регламент рассмотрения заявок (этапы, сроки, критерии оценки) хранится в репозитории проекта Region RP Helper (документация команды кураторов). В коде приложения регламент не зашит — настройки набора (`is_open`, `open_date`, `close_date`, `close_reason`, `close_message`) задаются через таблицу `application_settings` в Supabase.

## Развёртывание на Vercel

1. Подключите репозиторий к [Vercel](https://vercel.com); production branch — `main`.
2. В Project Settings → Environment Variables задайте переменные для Production, Preview и Development:
   - `NEXT_PUBLIC_SUPABASE_URL` — Config (Public)
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Config (Public)
   - `NEXT_PUBLIC_APP_URL` — Config (Public); для Production: `https://events-helper.vercel.app`, для Preview/Development — URL соответствующего окружения
   - `SUPABASE_SERVICE_ROLE_KEY` — Secret, только server-side
   - `APP_SECRET_SALT` — Secret, только server-side
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `DISCORD_*` — опционально, если используются соответствующие интеграции
3. После изменения переменных с префиксом `NEXT_PUBLIC_*` сделайте Redeploy — они встраиваются в клиентскую сборку.
4. В Supabase Auth → URL Configuration укажите Site URL = `https://events-helper.vercel.app`, а в Redirect URLs добавьте `https://events-helper.vercel.app/**` и `http://localhost:3000/**`.
5. Примените SQL из `supabase/migrations/`, `supabase/functions/`, `supabase/security/` и `supabase/indexes.sql` через SQL Editor в порядке из раздела «Миграции базы данных» (если они ещё не применены к проекту).
6. Включите провайдер Email/Password в Supabase Auth.
7. Выполните Deploy.

## Безопасность

- Файлы `.env*` (кроме безопасного шаблона `.env.example`), `node_modules/`, `.next/` и `.vercel/` исключены из репозитория через `.gitignore`
- Реальные секретные ключи не хранятся в коде
- RLS-политики защищают данные на уровне базы
- `SUPABASE_SERVICE_ROLE_KEY` используется только на сервере
- Секретные коды заявок хранятся только в виде хеша (SHA-256 с солью)
- Публичная проверка статуса возвращает одинаковый ответ для несуществующей заявки и неверного кода (защита от перебора)

## Лицензия

Частный проект Region RP Helper.
