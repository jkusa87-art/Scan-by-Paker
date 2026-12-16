// Tłumaczenia: klucz = tekst polski, wartość = angielski. Języki inne niż polski dostają angielski.
(function (root) {
  const EN = {
    'zeskanuje dokument': 'scans your document',
    '📂 Folder ze skanami': '📂 Scans folder',
    'Otwórz folder ze skanami': 'Open the scans folder',
    'Skaner': 'Scanner',
    'Odśwież listę skanerów': 'Refresh the scanner list',
    'Źródło papieru': 'Paper source',
    'Szyba skanera': 'Flatbed glass',
    'Podajnik dokumentów': 'Document feeder',
    'Ustawienia skanowania': 'Scan settings',
    'Tryb': 'Mode',
    'Kolorowy': 'Color',
    'Odcienie szarości': 'Grayscale',
    'Czarno-biały': 'Black and white',
    'Rozdzielczość': 'Resolution',
    '100 DPI (szkic)': '100 DPI (draft)',
    '200 DPI (zalecane)': '200 DPI (recommended)',
    '300 DPI (wysoka)': '300 DPI (high)',
    '600 DPI (bardzo wysoka)': '600 DPI (very high)',
    'Zapis': 'Saving',
    'Format pliku': 'File format',
    'Jakość JPEG:': 'JPEG quality:',
    'Nazwa pliku': 'File name',
    'Możesz użyć: {data} i {godzina}': 'You can use: {date} and {time}',
    'Zapisuj od razu po zeskanowaniu': 'Save right after scanning',
    'Wiele stron w jednym pliku PDF': 'Multiple pages in one PDF file',
    'Pokaż plik w folderze po zapisie': 'Show the file in its folder after saving',
    'Stały folder zapisu': 'Permanent save folder',
    'Zmień folder…': 'Change folder…',
    'Otwórz': 'Open',
    'Wybrany folder zostaje zapamiętany na stałe.': 'The chosen folder is remembered permanently.',
    'Wygląd': 'Appearance',
    'Motyw': 'Theme',
    'Automatyczny': 'Automatic',
    'Jasny': 'Light',
    'Ciemny': 'Dark',
    'Język': 'Language',
    '🔍 Podgląd': '🔍 Preview',
    '▶ Skanuj': '▶ Scan',
    'Obróć w lewo': 'Rotate left',
    'Obróć w prawo': 'Rotate right',
    'Skanuj cały obszar': 'Scan the whole area',
    'Cały obszar': 'Whole area',
    'Połóż dokument na skanerze i kliknij': 'Place the document on the scanner and click',
    'Podgląd': 'Preview',
    'Na podglądzie możesz zaznaczyć myszką obszar do zeskanowania.': 'In the preview you can select the area to scan with the mouse.',
    'Skanowanie…': 'Scanning…',
    'Strony i pliki do zapisu': 'Pages and files to save',
    '➕ Dodaj plik PDF / obraz…': '➕ Add PDF / image file…',
    'Dodaj istniejące pliki PDF lub obrazy, aby połączyć je ze skanami': 'Add existing PDF files or images to merge them with your scans',
    '💾 Zapisz / połącz w PDF': '💾 Save / merge into PDF',
    'Wyczyść listę': 'Clear the list',
    // dynamiczne
    'Szukam skanerów…': 'Looking for scanners…',
    'Nie znaleziono skanera. Włącz urządzenie, podłącz je i kliknij ⟳.': 'No scanner found. Turn the device on, connect it and click ⟳.',
    'Znaleziono: {0}': 'Found: {0}',
    'Podgląd – zaznacz myszką obszar do zeskanowania': 'Preview – select the area to scan with the mouse',
    'Strona {0} z {1} · {2}×{3} px · {4} DPI': 'Page {0} of {1} · {2}×{3} px · {4} DPI',
    'Strona {0}': 'Page {0}',
    '{0} str.': '{0} pp.',
    'Przesuń wyżej': 'Move up',
    'Przesuń niżej': 'Move down',
    'Usuń z listy': 'Remove from the list',
    'Usuń stronę': 'Remove page',
    'Dodano: {0}. Nie udało się otworzyć: {1}': 'Added: {0}. Could not open: {1}',
    'Dodano plików: {0}. Ustaw kolejność strzałkami i kliknij Zapisz.': 'Files added: {0}. Set the order with the arrows and click Save.',
    'Zaznaczono obszar – kliknij Skanuj, aby zeskanować tylko ten fragment.': 'Area selected – click Scan to scan only this part.',
    'Najpierw wybierz skaner.': 'Choose a scanner first.',
    'Podgląd…': 'Preview…',
    'Skanuję podgląd…': 'Scanning the preview…',
    'Podgląd gotowy. Możesz zaznaczyć obszar myszką.': 'Preview ready. You can select an area with the mouse.',
    'Skanuję…': 'Scanning…',
    'Zeskanowano stronę {0}. Zeskanuj kolejną lub zapisz.': 'Page {0} scanned. Scan another or save.',
    'Zapisuję…': 'Saving…',
    'Zapisano w folderze {0}: {1}': 'Saved in folder {0}: {1}',
    'Obracanie działa na zeskanowanych stronach.': 'Rotating works on scanned pages.',
    'Folder zapisu zmieniony i zapamiętany: {0}': 'Save folder changed and remembered: {0}',
    'Skanowanie obejmie cały obszar.': 'Scanning will cover the whole area.',
    'Tryb symulacji – bez prawdziwego skanera.': 'Simulation mode – no real scanner.',
    // błędy z procesu głównego
    'Błąd skanera': 'Scanner error',
    'Nie znaleziono SANE (polecenie scanimage). Zainstaluj pakiet sane-utils.': 'SANE (the scanimage command) was not found. Install the sane-utils package.',
    'Ten system nie jest jeszcze obsługiwany.': 'This system is not supported yet.',
    'Nie znaleziono skanera. Sprawdź, czy jest włączony i podłączony.': 'Scanner not found. Check that it is turned on and connected.',
    'Skaner nie zwrócił obrazu.': 'The scanner returned no image.',
    'Błąd skanowania': 'Scanning error',
    'Brak stron do zapisania.': 'There are no pages to save.',
    'Na liście są pliki PDF – wybierz format zapisu PDF, aby je połączyć.': 'The list contains PDF files – choose PDF as the save format to merge them.',
    'Wybierz stały folder na zeskanowane dokumenty': 'Choose a permanent folder for scanned documents',
    'Wybierz pliki do połączenia': 'Choose files to merge',
    'PDF i obrazy': 'PDF and images',
    'Skanuj całą szybę…': 'Scan the whole glass…'
  };
  function make(lang) {
    return function T(pl) {
      let s = lang === 'pl' ? pl : (EN[pl] || pl);
      for (let i = 1; i < arguments.length; i++) s = s.split('{' + (i - 1) + '}').join(arguments[i]);
      return s;
    };
  }
  function resolve(pref, locale) {
    if (pref === 'pl' || pref === 'en') return pref;
    return String(locale || '').toLowerCase().startsWith('pl') ? 'pl' : 'en';
  }
  const api = { EN, make, resolve };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.I18N = api;
})(this);
