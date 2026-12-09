# Научный портал лабораторий Университета Иннополис

Единый веб-портал научно-исследовательских лабораторий Университета Иннополис (инициатор — лаборатория «ИИ в образовании»). Платформа объединяет преподавателей и научных сотрудников, публикующих актуальные исследования и задачи, со студентами Иннополиса и внешних университетов.

## Основные возможности MVP

- **Главная страница (`/`)**: описание платформы, живые метрики, подборка открытых исследований, список лабораторий и два ключевых входа — **«Студентам»** и **«Преподавателям»**.
- **Публичный каталог студентов (`/students`)**:
  - Карточки исследований, научных статей, тем ВКР (MSc/PhD), конференций и задач для студентов.
  - Поиск по ключевым словам, фильтрация по лабораториям, типам, направлениям и доступности для внешних вузов.
  - Просмотр подробной карточки проекта и отклик с автоматической привязкой к исследованию, лаборатории и руководителю.
  - Отдельные сценарии для студентов, которые **только хотят присоединиться** (общая заявка) и которые **уже ведут исследование**.
  - Поддержка студентов Университета Иннополис и внешних университетов.
- **Защищённый раздел преподавателей (`/faculty`)**:
  - Серверная защита паролем с подписанной `HttpOnly` cookie (изолирована в `src/lib/auth/faculty-auth.ts` для последующей замены на университетский SSO).
  - Расширяемая форма публикации (`src/lib/forms/research-form-config.ts`) для всех 5 типов научной активности.
  - Переключатели **«Доступно для участия студентов»** и **«Разрешена публичная публикация»** (внутренние записи не попадают в публичный API).
  - Реестр всех записей (публичных и внутренних) и просмотр входящих студенческих заявок с уникальными ID (`RES-...`, `APP-...`).
- **Интеграционный слой хранения (`src/lib/storage/`)**:
  - Абстракция `ResearchRepository`, позволяющая перейти с Google Sheets на PostgreSQL без переработки UI и API.
  - Серверный клиент **Google Sheets API v4 через OAuth 2.0 + Refresh Token** (без Service Account).
  - Безопасный режим по умолчанию (`STORAGE_PROVIDER=demo`, `GOOGLE_SHEETS_WRITE_ENABLED=false`), не изменяющий существующие листы и столбцы таблицы до согласования структуры.
- **Безопасность и валидация**:
  - Серверная и клиентская валидация через `React Hook Form + Zod`.
  - Защита от спама и дублей: honeypot-поле, rate limiting, окно блокировки повторных отправок.
  - Приватные контакты руководителей и внутренние черновики исключены из публичного каталога (`/api/research`).
  - Хук для опциональных email-уведомлений преподавателей (`src/lib/notifications/email-notifier.ts`).

## Технологический стек

- **Next.js (App Router)** + **TypeScript**
- **Tailwind CSS v4** + **shadcn/ui** (Radix UI primitives) + **Lucide Icons**
- **React Hook Form** + **Zod**
- **Google Sheets API (`googleapis`)** + **Google OAuth 2.0**

## Быстрый старт

1. Установите зависимости:

```bash
npm install
```

2. Скопируйте файл переменных окружения:

```bash
cp .env.example .env.local
```

3. Запустите проект в режиме разработки:

```bash
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000).

> **Демо-доступ в раздел преподавателей (`/faculty`)**: если переменная `FACULTY_ACCESS_PASSWORD` не задана в `.env.local`, по умолчанию используется пароль `innopolis-faculty-demo`. Для продакшена обязательно задайте `FACULTY_ACCESS_PASSWORD` и `SESSION_SECRET`.

## Подключение закрытой Google-таблицы (OAuth 2.0 + Refresh Token)

Приложение использует **только серверный OAuth 2.0** от имени вашего Google-аккаунта (без Service Account). Секреты никогда не передаются на frontend.

### Шаг 1. Настройка Google Cloud Console

1. Перейдите в [Google Cloud Console](https://console.cloud.google.com/) и выберите или создайте проект.
2. Включите **Google Sheets API** (*APIs & Services → Library → Google Sheets API → Enable*).
3. Настройте **OAuth consent screen**:
   - Тип: *External* (или *Internal* для Google Workspace).
   - Добавьте свой Google-аккаунт в список *Test users*.
   - Добавьте scope: `https://www.googleapis.com/auth/spreadsheets`.
4. Создайте **OAuth 2.0 Client ID** (*Credentials → Create Credentials → OAuth client ID → Web application*):
   - В *Authorized redirect URIs* добавьте `https://developers.google.com/oauthplayground` (удобно для одноразового получения refresh token).
   - Сохраните `Client ID` и `Client Secret`.

### Шаг 2. Получение Refresh Token

1. Откройте [OAuth 2.0 Playground](https://developers.google.com/oauthplayground/).
2. Нажмите на иконку настроек (⚙️) справа сверху, включите **Use your own OAuth credentials** и введите ваши `Client ID` и `Client Secret`.
3. В списке API выберите **Google Sheets API v4** → `https://www.googleapis.com/auth/spreadsheets` и нажмите **Authorize APIs**.
4. Войдите под Google-аккаунтом, у которого есть доступ к закрытой таблице, и выдайте разрешение.
5. Нажмите **Exchange authorization code for tokens** и скопируйте **Refresh token**.

### Шаг 3. Активация в `.env.local`

Заполните `.env.local`:

```env
STORAGE_PROVIDER=google_sheets
GOOGLE_SHEETS_WRITE_ENABLED=false # переключите в true только после согласования листов и столбцов
GOOGLE_SHEETS_SPREADSHEET_ID=19_DiAixeYfAsoc5nRAJp8AQODbQy1SSuXlZQ6gWjUzY
GOOGLE_SHEETS_RESEARCH_RANGE=Research!A2:V
GOOGLE_SHEETS_APPLICATIONS_RANGE=Applications!A2:S
GOOGLE_OAUTH_CLIENT_ID=...
GOOGLE_OAUTH_CLIENT_SECRET=...
GOOGLE_OAUTH_REFRESH_TOKEN=...
```

> **Важно**: адаптер маппинга колонок находится в `src/lib/storage/sheets-mapper.ts`, а расширяемый список дополнительных полей формы — в `src/lib/forms/research-form-config.ts`. После утверждения финальной структуры таблицы достаточно обновить порядок колонок в `sheets-mapper.ts` и установить `GOOGLE_SHEETS_WRITE_ENABLED=true`.

## Переход на PostgreSQL в будущем

Вся работа с данными изолирована за интерфейсом `ResearchRepository` (`src/lib/storage/repository.ts`). Для миграции на PostgreSQL (Prisma/Drizzle) достаточно реализовать `PostgresRepository implements ResearchRepository` и подключить его в `src/lib/storage/index.ts`.

## Проверка сборки и качества кода

```bash
npm run lint
npm run build
```
