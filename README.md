# Портфолио Дмитрия Литвинова

Сайт backend-разработчика: проекты на Python и Go, услуги и контакты. Сайт адаптивный, не требует JavaScript и не запрашивает сторонние сервисы при открытии.

**Сайт:** https://d1m4ik-creator.github.io/MyPortfolio/

## Локальный запуск

```sh
python3 -m http.server 8000 --directory dist
```

Откройте http://localhost:8000. Можно также открыть `dist/index.html` из файловой системы.

- `dist/index.html` — содержание и семантическая разметка.
- `dist/styles.css` — адаптивная вёрстка.
- `dist/assets/` — портрет, фавикон и локальные файлы Golos Text (SIL Open Font License).
- `scripts/check_site.py` — проверка ссылок на ресурсы и якоря.
- `.openai/hosting.json` — конфигурация прежнего сайта для Sites; GitHub Pages её не использует.

## Публикация

В **Settings → Pages → Build and deployment** источником выбран **GitHub Actions**. Workflow проверяет сайт и публикует только `dist/` при обновлении `main`. Ручной запуск: **Actions → Deploy portfolio → Run workflow**.

Проверка локальных ссылок:

```sh
python3 scripts/check_site.py
```

Исходные сертификаты и другие документы не входят в репозиторий.
