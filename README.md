# GFL 2027 – nowa wersja strony

## Wdrożenie (kolejność ma znaczenie)
1. **Kopia zapasowa** obecnej strony z serwera.
2. Wgraj wszystkie pliki z tej paczki do katalogu głównego (podmień `*.html` i zawartość `assets/gfl/`).
3. **Czcionka:** pobierz `BebasNeue-Regular.woff2` (Google Fonts → Bebas Neue → Download, albo google-webfonts-helper)
   i wrzuć do `assets/fonts/BebasNeue-Regular.woff2`. Bez tego nagłówki wyświetlą się zastępczą czcionką.
4. Sprawdź stronę, a potem usuń stare, nieużywane pliki:
   `assets/bootstrap/`, `assets/gfl/gfl.js`, `assets/gfl/start.js`.

Pliki multimediów zostają bez zmian: `assets/images/…`, `assets/video/hero.mp4`, `assets/video/hero-poster.jpg`, `assets/zapowiedz.mp3`.

## Co edytujesz na co dzień
| Co | Gdzie |
|---|---|
| Data startu sezonu, linki do arkuszy, herby, aliasy | `assets/gfl/config.js` |
| Mistrzowie / królowie strzelców po sezonie, archiwum | `assets/gfl/archiwum.js` |
| Tekst „przerwy” na stronie głównej | `assets/gfl/home.js` → `OFFSEASON` |
| Menu, stopka, social media (wszystkie strony naraz) | `assets/gfl/layout.js` → `NAV`, `SOCIAL` |
| Kolory, odstępy, czcionki | `assets/gfl/gfl.css` → sekcja `TOKENY` |

## Ważne
- Skrypty to **moduły ES** – strona działa z serwera (https://…), a nie po dwukliku pliku z dysku.
  Do testów lokalnych: w folderze strony `python -m http.server` i wejdź na http://localhost:8000
- Format arkuszy Google się nie zmienił – nic tam nie ruszasz.
