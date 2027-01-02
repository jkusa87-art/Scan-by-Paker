; Instalator „Prosty Skaner Dokumentów by Paker” – NSIS 3, kodowanie UTF-8
Unicode true
ManifestDPIAware true
!define APPNAME "Prosty Skaner Dokumentów by Paker"
!define EXE "Prosty Skaner Dokumentów by Paker.exe"
!ifndef VERSION
  !define VERSION "0.3.28"
!endif
!ifndef SRCDIR
  !define SRCDIR "dist\win-unpacked"
!endif
!define UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PakerScan"

!ifdef LEGACY ; 32 bity, Windows 7 i nowsze
OutFile "Scan-Windows7.exe"
InstallDir "$PROGRAMFILES32\Scan by Paker"
!else
OutFile "Scan-Setup-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Scan by Paker"
!endif
InstallDirRegKey HKLM "${UNINSTKEY}" "InstallLocation"
RequestExecutionLevel admin
SetCompressor /SOLID lzma
SetCompressorDictSize 64
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "${APPNAME}"
VIAddVersionKey "FileDescription" "Instalator ${APPNAME}"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Copyright © 2026 PakerSoft (pakersoft.com) – licencja MIT"
VIAddVersionKey "CompanyName" "Paker"

!include "MUI2.nsh"
!include "x64.nsh"
!include "FileFunc.nsh"
!include "LogicLib.nsh"
!ifdef LEGACY
  !include "WinVer.nsh"
!endif
!include "nsDialogs.nsh"
!include "skroty.nsh"
!include "wznowienie.nsh"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_WELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_UNWELCOMEFINISHPAGE_BITMAP "welcome.bmp"
!define MUI_HEADERIMAGE
!define MUI_HEADERIMAGE_RIGHT
!define MUI_HEADERIMAGE_BITMAP "header.bmp"
!define MUI_ABORTWARNING
!define MUI_LANGDLL_REGISTRY_ROOT "HKLM"
!define MUI_LANGDLL_REGISTRY_KEY "Software\Paker\Scan"
!define MUI_LANGDLL_REGISTRY_VALUENAME "InstallerLanguage"

!define MUI_WELCOMEPAGE_TITLE "$(T_WELCOME)"
!ifdef LEGACY
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)$\r$\n$\r$\n$(T_WIN7)"
!else
  !define MUI_WELCOMEPAGE_TEXT "$(T_WELCOME_TEXT)"
!endif

!define MUI_PAGE_CUSTOMFUNCTION_SHOW WelcomeAnimShow
!define MUI_PAGE_CUSTOMFUNCTION_LEAVE WelcomeAnimLeave
!insertmacro MUI_PAGE_WELCOME
Page custom LangPageShow LangPageLeave

; ───── animowany ekran powitalny (5 klatek skanowania, w pętli) ─────
Var AnimIdx
Var AnimImg
Function WelcomeAnimShow
  InitPluginsDir
  ${If} $LANGUAGE != 1045
    File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-en-1.bmp"
    File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-en-2.bmp"
    File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-en-3.bmp"
    File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-en-4.bmp"
    File "/oname=$PLUGINSDIR\wa5.bmp" "welcome-en-5.bmp"
  ${Else}
    File "/oname=$PLUGINSDIR\wa1.bmp" "welcome-1.bmp"
    File "/oname=$PLUGINSDIR\wa2.bmp" "welcome-2.bmp"
    File "/oname=$PLUGINSDIR\wa3.bmp" "welcome-3.bmp"
    File "/oname=$PLUGINSDIR\wa4.bmp" "welcome-4.bmp"
    File "/oname=$PLUGINSDIR\wa5.bmp" "welcome-5.bmp"
  ${EndIf}
  StrCpy $AnimIdx 0
  StrCpy $AnimImg ""
  ${NSD_CreateTimer} WelcomeAnimTick 350
FunctionEnd
Function WelcomeAnimTick
  Push $0
  IntOp $AnimIdx $AnimIdx + 1
  ${If} $AnimIdx >= 5
    StrCpy $AnimIdx 0
  ${EndIf}
  IntOp $0 $AnimIdx + 1
  ${If} $AnimImg != ""
    ${NSD_FreeImage} $AnimImg
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.WelcomePage.Image "$PLUGINSDIR\wa$0.bmp" $AnimImg
  Pop $0
FunctionEnd
Function WelcomeAnimLeave
  ${NSD_KillTimer} WelcomeAnimTick
FunctionEnd

!insertmacro MUI_PAGE_LICENSE "license.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES

!define MUI_FINISHPAGE_TITLE "$(T_FINISH)"
!define MUI_FINISHPAGE_TEXT "$(T_FINISH_TEXT)"
!define MUI_FINISHPAGE_RUN ""
!define MUI_FINISHPAGE_RUN_TEXT "$(T_RUN)"
!define MUI_FINISHPAGE_RUN_FUNCTION RunAsUser
!define MUI_PAGE_CUSTOMFUNCTION_SHOW FinishImgShow
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Polish"
!insertmacro MUI_LANGUAGE "German"
!insertmacro MUI_LANGUAGE "French"
!insertmacro MUI_LANGUAGE "Spanish"
!insertmacro MUI_LANGUAGE "Italian"
!insertmacro MUI_LANGUAGE "PortugueseBR"
!insertmacro MUI_LANGUAGE "Dutch"
!insertmacro MUI_LANGUAGE "Czech"
!insertmacro MUI_LANGUAGE "Slovak"
!insertmacro MUI_LANGUAGE "Ukrainian"
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "Turkish"
!insertmacro MUI_LANGUAGE "SimpChinese"
!define LP_FULL
!include "langpage.nsh"
!ifdef LEGACY
  !include "win7.nsh"
!endif
!insertmacro MUI_RESERVEFILE_LANGDLL

LangString APPTITLE ${LANG_POLISH} "Prosty Skaner Dokumentów by Paker"
LangString APPTITLE ${LANG_ENGLISH} "Simple Document Scanner by Paker"
Name "$(APPTITLE)"
BrandingText "$(APPTITLE) ${VERSION}"
LangString T_WELCOME ${LANG_POLISH} "Prosty Skaner Dokumentów by Paker"
LangString T_WELCOME ${LANG_ENGLISH} "Simple Document Scanner by Paker"
LangString T_WELCOME_TEXT ${LANG_POLISH} "Prosty, darmowy skaner dokumentów z rodziny programów Paker – bez konta.$\r$\n$\r$\nWybierasz skaner, robisz podgląd, zapisujesz skany w stałym folderze jako PDF, JPG lub PNG i łączysz je z innymi plikami PDF.$\r$\n$\r$\nKliknij Dalej, aby kontynuować."
LangString T_WELCOME_TEXT ${LANG_ENGLISH} "A simple, free document scanner from the Paker family of programs – no account needed.$\r$\n$\r$\nPick a scanner, preview, save scans to a permanent folder as PDF, JPG or PNG, and merge them with other PDF files.$\r$\n$\r$\nClick Next to continue."
LangString T_FINISH ${LANG_POLISH} "Gotowe"
LangString T_FINISH ${LANG_ENGLISH} "Done"
LangString T_FINISH_TEXT ${LANG_POLISH} "Prosty Skaner Dokumentów by Paker jest zainstalowany.$\r$\n$\r$\nProgram niczego nie wysyła z Twojego komputera. Skany zapisują się tylko w wybranym przez Ciebie folderze."
LangString T_FINISH_TEXT ${LANG_ENGLISH} "Simple Document Scanner by Paker is installed.$\r$\n$\r$\nThe program sends nothing from your computer. Scans are saved only to the folder you choose."
LangString T_RUN ${LANG_POLISH} "Uruchom Prosty Skaner Dokumentów by Paker"
LangString T_RUN ${LANG_ENGLISH} "Run Simple Document Scanner by Paker"
LangString M_X64 ${LANG_POLISH} "Ten program wymaga 64-bitowego Windows 10 lub 11."
LangString M_X64 ${LANG_ENGLISH} "This program requires 64-bit Windows 10 or 11."
LangString M_SHORTCUT ${LANG_POLISH} "Skaner dokumentów"
LangString M_SHORTCUT ${LANG_ENGLISH} "Document scanner"

LangString APPTITLE ${LANG_GERMAN} "Einfacher Dokumentenscanner by Paker"
LangString T_WELCOME ${LANG_GERMAN} "Einfacher Dokumentenscanner by Paker"
LangString T_WELCOME_TEXT ${LANG_GERMAN} "Einfacher, kostenloser Dokumentenscanner aus der Paker-Familie – ohne Konto.$\r$\n$\r$\nScanner wählen, Vorschau ansehen, Scans dauerhaft als PDF, JPG oder PNG speichern und mit anderen PDF-Dateien zusammenführen.$\r$\n$\r$\nKlicken Sie auf Weiter."
LangString T_FINISH ${LANG_GERMAN} "Fertig"
LangString T_FINISH_TEXT ${LANG_GERMAN} "Einfacher Dokumentenscanner by Paker wurde installiert.$\r$\n$\r$\nDas Programm sendet nichts von Ihrem Computer. Scans werden nur im von Ihnen gewählten Ordner gespeichert."
LangString T_RUN ${LANG_GERMAN} "Einfacher Dokumentenscanner by Paker starten"
LangString M_X64 ${LANG_GERMAN} "Dieses Programm benötigt Windows 10 oder 11 (64 Bit)."
LangString M_SHORTCUT ${LANG_GERMAN} "Dokumentenscanner"
LangString APPTITLE ${LANG_FRENCH} "Scanner de documents simple by Paker"
LangString T_WELCOME ${LANG_FRENCH} "Scanner de documents simple by Paker"
LangString T_WELCOME_TEXT ${LANG_FRENCH} "Scanner de documents simple et gratuit de la famille Paker – sans compte.$\r$\n$\r$\nChoisissez un scanner, affichez l’aperçu, enregistrez les numérisations dans un dossier permanent en PDF, JPG ou PNG et fusionnez-les avec d’autres PDF.$\r$\n$\r$\nCliquez sur Suivant pour continuer."
LangString T_FINISH ${LANG_FRENCH} "Terminé"
LangString T_FINISH_TEXT ${LANG_FRENCH} "Scanner de documents simple by Paker est installé.$\r$\n$\r$\nLe programme n’envoie rien depuis votre ordinateur. Les numérisations sont enregistrées uniquement dans le dossier que vous choisissez."
LangString T_RUN ${LANG_FRENCH} "Lancer Scanner de documents simple by Paker"
LangString M_X64 ${LANG_FRENCH} "Ce programme nécessite Windows 10 ou 11 en 64 bits."
LangString M_SHORTCUT ${LANG_FRENCH} "Scanner de documents"
LangString APPTITLE ${LANG_SPANISH} "Escáner de documentos sencillo by Paker"
LangString T_WELCOME ${LANG_SPANISH} "Escáner de documentos sencillo by Paker"
LangString T_WELCOME_TEXT ${LANG_SPANISH} "Escáner de documentos sencillo y gratuito de la familia Paker, sin cuenta.$\r$\n$\r$\nElige un escáner, mira la vista previa, guarda los escaneos en una carpeta permanente como PDF, JPG o PNG y combínalos con otros PDF.$\r$\n$\r$\nHaz clic en Siguiente para continuar."
LangString T_FINISH ${LANG_SPANISH} "Listo"
LangString T_FINISH_TEXT ${LANG_SPANISH} "Escáner de documentos sencillo by Paker está instalado.$\r$\n$\r$\nEl programa no envía nada desde tu equipo. Los escaneos se guardan solo en la carpeta que elijas."
LangString T_RUN ${LANG_SPANISH} "Ejecutar Escáner de documentos sencillo by Paker"
LangString M_X64 ${LANG_SPANISH} "Este programa requiere Windows 10 u 11 de 64 bits."
LangString M_SHORTCUT ${LANG_SPANISH} "Escáner de documentos"
LangString APPTITLE ${LANG_ITALIAN} "Scanner di documenti semplice by Paker"
LangString T_WELCOME ${LANG_ITALIAN} "Scanner di documenti semplice by Paker"
LangString T_WELCOME_TEXT ${LANG_ITALIAN} "Scanner di documenti semplice e gratuito della famiglia Paker, senza account.$\r$\n$\r$\nScegli uno scanner, guarda l’anteprima, salva le scansioni in una cartella permanente come PDF, JPG o PNG e uniscile ad altri PDF.$\r$\n$\r$\nFai clic su Avanti per continuare."
LangString T_FINISH ${LANG_ITALIAN} "Fine"
LangString T_FINISH_TEXT ${LANG_ITALIAN} "Scanner di documenti semplice by Paker è installato.$\r$\n$\r$\nIl programma non invia nulla dal computer. Le scansioni vengono salvate solo nella cartella che scegli."
LangString T_RUN ${LANG_ITALIAN} "Avvia Scanner di documenti semplice by Paker"
LangString M_X64 ${LANG_ITALIAN} "Questo programma richiede Windows 10 o 11 a 64 bit."
LangString M_SHORTCUT ${LANG_ITALIAN} "Scanner di documenti"
LangString APPTITLE ${LANG_PORTUGUESEBR} "Scanner de documentos simples by Paker"
LangString T_WELCOME ${LANG_PORTUGUESEBR} "Scanner de documentos simples by Paker"
LangString T_WELCOME_TEXT ${LANG_PORTUGUESEBR} "Scanner de documentos simples e gratuito da família Paker – sem conta.$\r$\n$\r$\nEscolha um scanner, veja a pré-visualização, salve as digitalizações em uma pasta permanente como PDF, JPG ou PNG e mescle-as com outros PDFs.$\r$\n$\r$\nClique em Avançar para continuar."
LangString T_FINISH ${LANG_PORTUGUESEBR} "Concluído"
LangString T_FINISH_TEXT ${LANG_PORTUGUESEBR} "Scanner de documentos simples by Paker foi instalado.$\r$\n$\r$\nO programa não envia nada do seu computador. As digitalizações são salvas apenas na pasta que você escolher."
LangString T_RUN ${LANG_PORTUGUESEBR} "Executar Scanner de documentos simples by Paker"
LangString M_X64 ${LANG_PORTUGUESEBR} "Este programa requer Windows 10 ou 11 de 64 bits."
LangString M_SHORTCUT ${LANG_PORTUGUESEBR} "Scanner de documentos"
LangString APPTITLE ${LANG_DUTCH} "Eenvoudige documentscanner by Paker"
LangString T_WELCOME ${LANG_DUTCH} "Eenvoudige documentscanner by Paker"
LangString T_WELCOME_TEXT ${LANG_DUTCH} "Eenvoudige, gratis documentscanner uit de Paker-familie – zonder account.$\r$\n$\r$\nKies een scanner, bekijk het voorbeeld, sla scans op in een vaste map als pdf, JPG of PNG en voeg ze samen met andere pdf’s.$\r$\n$\r$\nKlik op Volgende om door te gaan."
LangString T_FINISH ${LANG_DUTCH} "Klaar"
LangString T_FINISH_TEXT ${LANG_DUTCH} "Eenvoudige documentscanner by Paker is geïnstalleerd.$\r$\n$\r$\nHet programma verzendt niets van uw computer. Scans worden alleen opgeslagen in de map die u kiest."
LangString T_RUN ${LANG_DUTCH} "Eenvoudige documentscanner by Paker starten"
LangString M_X64 ${LANG_DUTCH} "Dit programma vereist 64-bits Windows 10 of 11."
LangString M_SHORTCUT ${LANG_DUTCH} "Documentscanner"
LangString APPTITLE ${LANG_CZECH} "Jednoduchý skener dokumentů by Paker"
LangString T_WELCOME ${LANG_CZECH} "Jednoduchý skener dokumentů by Paker"
LangString T_WELCOME_TEXT ${LANG_CZECH} "Jednoduchý a bezplatný skener dokumentů z rodiny Paker – bez účtu.$\r$\n$\r$\nVyberete skener, prohlédnete si náhled, skeny uložíte do trvalé složky jako PDF, JPG nebo PNG a sloučíte je s dalšími soubory PDF.$\r$\n$\r$\nPokračujte tlačítkem Další."
LangString T_FINISH ${LANG_CZECH} "Hotovo"
LangString T_FINISH_TEXT ${LANG_CZECH} "Jednoduchý skener dokumentů by Paker je nainstalován.$\r$\n$\r$\nProgram z vašeho počítače nic neodesílá. Skeny se ukládají jen do složky, kterou si zvolíte."
LangString T_RUN ${LANG_CZECH} "Spustit Jednoduchý skener dokumentů by Paker"
LangString M_X64 ${LANG_CZECH} "Tento program vyžaduje 64bitový Windows 10 nebo 11."
LangString M_SHORTCUT ${LANG_CZECH} "Skener dokumentů"
LangString APPTITLE ${LANG_SLOVAK} "Jednoduchý skener dokumentov by Paker"
LangString T_WELCOME ${LANG_SLOVAK} "Jednoduchý skener dokumentov by Paker"
LangString T_WELCOME_TEXT ${LANG_SLOVAK} "Jednoduchý a bezplatný skener dokumentov z rodiny Paker – bez účtu.$\r$\n$\r$\nVyberiete skener, pozriete si náhľad, skeny uložíte do trvalého priečinka ako PDF, JPG alebo PNG a zlúčite ich s ďalšími súbormi PDF.$\r$\n$\r$\nPokračujte tlačidlom Ďalej."
LangString T_FINISH ${LANG_SLOVAK} "Hotovo"
LangString T_FINISH_TEXT ${LANG_SLOVAK} "Jednoduchý skener dokumentov by Paker je nainštalovaný.$\r$\n$\r$\nProgram z vášho počítača nič neodosiela. Skeny sa ukladajú iba do priečinka, ktorý si zvolíte."
LangString T_RUN ${LANG_SLOVAK} "Spustiť Jednoduchý skener dokumentov by Paker"
LangString M_X64 ${LANG_SLOVAK} "Tento program vyžaduje 64-bitový Windows 10 alebo 11."
LangString M_SHORTCUT ${LANG_SLOVAK} "Skener dokumentov"
LangString APPTITLE ${LANG_UKRAINIAN} "Простий сканер документів by Paker"
LangString T_WELCOME ${LANG_UKRAINIAN} "Простий сканер документів by Paker"
LangString T_WELCOME_TEXT ${LANG_UKRAINIAN} "Простий безкоштовний сканер документів родини Paker – без облікового запису.$\r$\n$\r$\nОберіть сканер, перегляньте результат, зберігайте скани в постійній папці як PDF, JPG або PNG та об’єднуйте їх з іншими файлами PDF.$\r$\n$\r$\nНатисніть «Далі», щоб продовжити."
LangString T_FINISH ${LANG_UKRAINIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_UKRAINIAN} "Простий сканер документів by Paker встановлено.$\r$\n$\r$\nПрограма нічого не надсилає з вашого комп’ютера. Скани зберігаються лише в обраній вами папці."
LangString T_RUN ${LANG_UKRAINIAN} "Запустити Простий сканер документів by Paker"
LangString M_X64 ${LANG_UKRAINIAN} "Для програми потрібна 64-бітна Windows 10 або 11."
LangString M_SHORTCUT ${LANG_UKRAINIAN} "Сканер документів"
LangString APPTITLE ${LANG_RUSSIAN} "Простой сканер документов by Paker"
LangString T_WELCOME ${LANG_RUSSIAN} "Простой сканер документов by Paker"
LangString T_WELCOME_TEXT ${LANG_RUSSIAN} "Простой бесплатный сканер документов семейства Paker – без учётной записи.$\r$\n$\r$\nВыберите сканер, посмотрите предпросмотр, сохраняйте сканы в постоянную папку как PDF, JPG или PNG и объединяйте их с другими файлами PDF.$\r$\n$\r$\nНажмите «Далее», чтобы продолжить."
LangString T_FINISH ${LANG_RUSSIAN} "Готово"
LangString T_FINISH_TEXT ${LANG_RUSSIAN} "Простой сканер документов by Paker установлен.$\r$\n$\r$\nПрограмма ничего не отправляет с вашего компьютера. Сканы сохраняются только в выбранную вами папку."
LangString T_RUN ${LANG_RUSSIAN} "Запустить Простой сканер документов by Paker"
LangString M_X64 ${LANG_RUSSIAN} "Для программы нужна 64-разрядная Windows 10 или 11."
LangString M_SHORTCUT ${LANG_RUSSIAN} "Сканер документов"
LangString APPTITLE ${LANG_TURKISH} "Basit Belge Tarayıcı by Paker"
LangString T_WELCOME ${LANG_TURKISH} "Basit Belge Tarayıcı by Paker"
LangString T_WELCOME_TEXT ${LANG_TURKISH} "Paker ailesinden basit ve ücretsiz belge tarayıcı – hesap gerekmez.$\r$\n$\r$\nTarayıcıyı seçin, önizlemeye bakın, taramaları kalıcı bir klasöre PDF, JPG veya PNG olarak kaydedin ve diğer PDF dosyalarıyla birleştirin.$\r$\n$\r$\nDevam etmek için İleri’ye tıklayın."
LangString T_FINISH ${LANG_TURKISH} "Bitti"
LangString T_FINISH_TEXT ${LANG_TURKISH} "Basit Belge Tarayıcı by Paker kuruldu.$\r$\n$\r$\nProgram bilgisayarınızdan hiçbir şey göndermez. Taramalar yalnızca seçtiğiniz klasöre kaydedilir."
LangString T_RUN ${LANG_TURKISH} "Basit Belge Tarayıcı by Paker uygulamasını çalıştır"
LangString M_X64 ${LANG_TURKISH} "Bu program 64 bit Windows 10 veya 11 gerektirir."
LangString M_SHORTCUT ${LANG_TURKISH} "Belge tarayıcı"
LangString APPTITLE ${LANG_SIMPCHINESE} "简易文档扫描 by Paker"
LangString T_WELCOME ${LANG_SIMPCHINESE} "简易文档扫描 by Paker"
LangString T_WELCOME_TEXT ${LANG_SIMPCHINESE} "Paker 系列简单免费的文档扫描程序,无需账号。$\r$\n$\r$\n选择扫描仪、查看预览,将扫描件以 PDF、JPG 或 PNG 保存到固定文件夹,并与其他 PDF 文件合并。$\r$\n$\r$\n点击“下一步”继续。"
LangString T_FINISH ${LANG_SIMPCHINESE} "完成"
LangString T_FINISH_TEXT ${LANG_SIMPCHINESE} "简易文档扫描 by Paker 已安装。$\r$\n$\r$\n本程序不会从您的电脑发送任何内容。扫描件只会保存到您选择的文件夹。"
LangString T_RUN ${LANG_SIMPCHINESE} "运行 简易文档扫描 by Paker"
LangString M_X64 ${LANG_SIMPCHINESE} "本程序需要 64 位 Windows 10 或 11。"
LangString M_SHORTCUT ${LANG_SIMPCHINESE} "文档扫描"


; Uruchomienie programu na koncie użytkownika (bez uprawnień administratora) – przez Eksploratora.
Function RunAsUser
  Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
FunctionEnd

Var FinImg
Function FinishImgShow
  InitPluginsDir
  ${If} $LANGUAGE != 1045
    File "/oname=$PLUGINSDIR\fin.bmp" "welcome-en.bmp"
  ${Else}
    File "/oname=$PLUGINSDIR\fin.bmp" "welcome.bmp"
  ${EndIf}
  ${NSD_SetStretchedImage} $mui.FinishPage.Image "$PLUGINSDIR\fin.bmp" $FinImg
FunctionEnd

Section "Program" SecMain
  SectionIn RO
  SetShellVarContext all
  ; zamknij działającą wersję (aktualizacja)
  !insertmacro PakerZapiszPrace "Prosty Skaner Dokumentów by Paker"
  nsExec::Exec 'taskkill /im "Scan by Paker.exe" /f'
  nsExec::Exec 'taskkill /im "Prosty Skan by Paker.exe" /f'
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 400
  ; folder instalacji zawsze kończy się na „Scan by Paker” – odinstalowanie nie usunie cudzych plików
  ${GetFileName} "$INSTDIR" $0
  ${If} $0 != "Scan by Paker"
    StrCpy $INSTDIR "$INSTDIR\Scan by Paker"
  ${EndIf}
!ifdef LEGACY
  !insertmacro PakerInnaKopia "${UNINSTKEY}"
!endif
  SetOutPath "$INSTDIR"
  ; stary interfejs usuwany, by nie zostały nieużywane pliki po aktualizacji
  Delete "$INSTDIR\Uninstall Scan by Paker.exe"
  Delete "$INSTDIR\Scan by Paker.exe"
  Delete "$INSTDIR\Prosty Skan by Paker.exe"
  Delete "$DESKTOP\Scan by Paker.lnk"
  File /r /x "*.pdb" "${SRCDIR}\*.*"
  File "license.txt"
  WriteUninstaller "$INSTDIR\Odinstaluj.exe"

  WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}" "" "$INSTDIR\${EXE}"
  Delete "$SMPROGRAMS\Prosty Skaner Dokumentów by Paker.lnk"
  Delete "$SMPROGRAMS\Simple Document Scanner by Paker.lnk"
  Delete "$SMPROGRAMS\Einfacher Dokumentenscanner by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner de Documents Simple by Paker.lnk"
  Delete "$SMPROGRAMS\Escáner de Documentos Sencillo by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner di Documenti Semplice by Paker.lnk"
  Delete "$SMPROGRAMS\Digitalização Simples by Paker.lnk"
  Delete "$SMPROGRAMS\Eenvoudige Documentenscanner by Paker.lnk"
  Delete "$SMPROGRAMS\Jednoduchý skener dokumentů by Paker.lnk"
  Delete "$SMPROGRAMS\Jednoduchý skener dokumentov by Paker.lnk"
  Delete "$SMPROGRAMS\Простий сканер документів by Paker.lnk"
  Delete "$SMPROGRAMS\Простой сканер документов by Paker.lnk"
  Delete "$SMPROGRAMS\Basit Belge Tarayıcı by Paker.lnk"
  Delete "$SMPROGRAMS\简易文档扫描仪 by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner de documents simple by Paker.lnk"
  Delete "$SMPROGRAMS\Escáner de documentos sencillo by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner di documenti semplice by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner de documentos simples by Paker.lnk"
  Delete "$SMPROGRAMS\Eenvoudige documentscanner by Paker.lnk"
  Delete "$SMPROGRAMS\简易文档扫描 by Paker.lnk"
  Delete "$SMPROGRAMS\Digitalizador de Documentos Simples by Paker.lnk"
  Delete "$SMPROGRAMS\Scan by Paker.lnk"
  Delete "$SMPROGRAMS\Simple Scan by Paker.lnk"
  Delete "$SMPROGRAMS\Prosty Skan by Paker.lnk"
  CreateShortCut "$SMPROGRAMS\$(APPTITLE).lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0 SW_SHOWNORMAL "" "$(M_SHORTCUT)"

  WriteRegStr HKLM "${UNINSTKEY}" "DisplayName" "$(APPTITLE)"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayIcon" "$INSTDIR\${EXE},0"
  WriteRegStr HKLM "${UNINSTKEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${UNINSTKEY}" "Publisher" "pakersoft.com"
  WriteRegStr HKLM "${UNINSTKEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKLM "${UNINSTKEY}" "UninstallString" '"$INSTDIR\Odinstaluj.exe"'
  WriteRegStr HKLM "${UNINSTKEY}" "QuietUninstallString" '"$INSTDIR\Odinstaluj.exe" /S'
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoModify" 1
  WriteRegDWORD HKLM "${UNINSTKEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  WriteRegDWORD HKLM "${UNINSTKEY}" "EstimatedSize" "$0"

  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd

; po cichej aktualizacji z programu (/S /RUN) – uruchom nową wersję na koncie użytkownika
Function .onInstSuccess
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/RUN" $R1
  ${IfNot} ${Errors}
    Exec '"$WINDIR\explorer.exe" "$INSTDIR\${EXE}"'
  ${EndIf}
FunctionEnd

Function .onInit
  Call LangParse
!ifdef LEGACY
  ${IfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "$(M_WIN7)"
    Abort
  ${EndIf}
  ${If} ${RunningX64} ; ten sam wpis co wydanie 64-bitowe, żeby widział go Menedżer
    SetRegView 64
  ${EndIf}
!else
  ${IfNot} ${RunningX64}
    MessageBox MB_ICONSTOP "$(M_X64)"
    Abort
  ${EndIf}
  SetRegView 64
!endif
FunctionEnd

Function un.onInit
  !insertmacro MUI_UNGETLANGUAGE
  ${If} ${RunningX64}
    SetRegView 64
  ${EndIf}
FunctionEnd

Section "Uninstall"
  SetShellVarContext all
  nsExec::Exec 'taskkill /im "${EXE}" /f'
  Sleep 300
  DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\App Paths\${EXE}"
  DeleteRegKey HKLM "Software\Paker\Scan"
  !insertmacro PakerUsunSkroty "$INSTDIR\${EXE}" all
  Delete "$SMPROGRAMS\Prosty Skaner Dokumentów by Paker.lnk"
  Delete "$SMPROGRAMS\Simple Document Scanner by Paker.lnk"
  Delete "$SMPROGRAMS\Einfacher Dokumentenscanner by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner de Documents Simple by Paker.lnk"
  Delete "$SMPROGRAMS\Escáner de Documentos Sencillo by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner di Documenti Semplice by Paker.lnk"
  Delete "$SMPROGRAMS\Digitalização Simples by Paker.lnk"
  Delete "$SMPROGRAMS\Eenvoudige Documentenscanner by Paker.lnk"
  Delete "$SMPROGRAMS\Jednoduchý skener dokumentů by Paker.lnk"
  Delete "$SMPROGRAMS\Jednoduchý skener dokumentov by Paker.lnk"
  Delete "$SMPROGRAMS\Простий сканер документів by Paker.lnk"
  Delete "$SMPROGRAMS\Простой сканер документов by Paker.lnk"
  Delete "$SMPROGRAMS\Basit Belge Tarayıcı by Paker.lnk"
  Delete "$SMPROGRAMS\简易文档扫描仪 by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner de documents simple by Paker.lnk"
  Delete "$SMPROGRAMS\Escáner de documentos sencillo by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner di documenti semplice by Paker.lnk"
  Delete "$SMPROGRAMS\Scanner de documentos simples by Paker.lnk"
  Delete "$SMPROGRAMS\Eenvoudige documentscanner by Paker.lnk"
  Delete "$SMPROGRAMS\简易文档扫描 by Paker.lnk"
  Delete "$SMPROGRAMS\Digitalizador de Documentos Simples by Paker.lnk"
  Delete "$SMPROGRAMS\Scan by Paker.lnk"
  Delete "$SMPROGRAMS\Simple Scan by Paker.lnk"
  Delete "$SMPROGRAMS\Prosty Skan by Paker.lnk"
  !include "uninstall-files.nsh"
  Delete "$INSTDIR\license.txt"
  Delete "$INSTDIR\Odinstaluj.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${UNINSTKEY}"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
