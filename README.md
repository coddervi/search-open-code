# BAGET Search

Независимый поисковик с собственным индексом BAGET Web. Публичный сайт: https://search.bagetproject.space/

## Архитектура
- Статический интерфейс: HTML, CSS и JavaScript в `public/`.
- Поиск по собственному JSON-индексу `public/search-index.json`.
- GitHub Actions запускает краулер и обновляет индекс.
- GitHub Pages публикует содержимое `public/`; постоянный Node.js-сервер не требуется.
- Поисковая выдача не использует DuckDuckGo.

## Индексация
Краулер обходит URL из `data/seeds.json`, учитывает `robots.txt`, ограничения скорости и лимит страниц. Наличие домена в списке seeds не означает, что он уже проиндексирован. Недоступные и запрещающие обход сайты пропускаются.

## GitHub Pages
Основной workflow: `.github/workflows/pages.yml`. В настройках репозитория выберите **Settings → Pages → Build and deployment → Source → GitHub Actions**.
