# Changelog

Tutte le modifiche di rilievo apportate a questo progetto saranno documentate in questo file.

## [3.8.2] - 2026-12-02

### Risolto
- **Errori di compilazione in `EditEvaluationPage` e `ReadonlyHintTooltipComponent`**: Rimossa la voce duplicata di `StudentDisabilityPopupComponent` negli `imports` e il riferimento errato `save` in `addIcons()` di `EditEvaluationPage`, e rimosse le chiavi duplicate in `addIcons()` di `ReadonlyHintTooltipComponent`.

## [3.8.1] - 2026-12-02

### Aggiunto
- **Suite di Test Dedicata per Permessi Cross-Docente e Tooltip Sola Lettura**:
  - Aggiunto [evaluation-permissions.util.spec.ts](src/app/shared/utils/evaluation-permissions.util.spec.ts) per validare le regole di proprietà (`ADMIN`, `TEACHER`, `STUDENT`, casi legacy/null) e i messaggi esplicativi dei tooltip.
  - Estesi i test di accessibilità WCAG 1.4.13 (`popover="hint"`, `aria-disabled="true"`, `aria-expanded`, persistenza hover/focus, chiusura `Escape`, blocco `Enter`/`Space`, fallback `beforetoggle`) in `ReadonlyHintTooltipComponent`.
  - Aggiunti test end-to-end a livello componente/DOM su `Evaluation4StudentComponent`, `EvaluationsListPage`, `Evaluations4ActivityPage`, `EditEvaluationPage` ed `EvaluationDialogPage` (incluso filtro *"Tutti i docenti / Solo i miei"*, visibilità studente/admin e preservazione del `teacherKey` originale in modifica da parte di un Admin).

## [3.8.0] - 2026-12-02

### Aggiunto
- **Visibilità Cross-Docente e Tooltip Esplicativi di Sola Lettura (`ReadonlyHintTooltipComponent`)**:
  - I docenti possono ora consultare anche le valutazioni assegnate da altri colleghi nella vista studente (`Evaluation4StudentComponent`), con badge del docente autore e filtro rapido *"Tutti i docenti / Solo i miei"*.
  - Introdotto il componente standalone Pure Signals `ReadonlyHintTooltipComponent` basato su Popover API (`popover="hint"`), CSS Anchor Positioning (`@supports`) e `aria-disabled="true"` per mostrare tooltip accessibili (hover, focus tastiera, click/tap, chiusura `Escape`) che spiegano perché non è possibile modificare, salvare o eliminare un voto assegnato da un altro docente.
- **Hardening Sicurezza Firestore (`firestore.rules` — `valutazioni`)**:
  - Rinforzate le regole su `valutazioni/{valutazioneId}`: lettura consentita a tutti i docenti/admin (e allo studente proprietario), mentre creazione, modifica ed eliminazione sono consentite solo ad Admin o al docente autore (`teacherKey == request.auth.uid`), con campi `teacherKey` e `studentKey` immutabili in aggiornamento e validazione di tipo/dimensione (`isValidEvaluation`).

### Risolto
- **Protezione Modifica/Archiviazione/Eliminazione Cross-Docente**: Bloccate le azioni di modifica, archiviazione, salvataggio ed eliminazione su valutazioni di altri docenti in `Evaluation4StudentComponent`, `EvaluationsListPage`, `Evaluations4ActivityPage`, `EditEvaluationPage` ed `EvaluationDialogPage` (preservando il `teacherKey` originale in caso di aggiornamento e garantendo pieno accesso agli utenti Admin).

## [3.7.3] - 2026-11-30

### Risolto
- **Ripristino Pulsante Salva nella Pagina Valutazione (`EvaluationDialogPage` & `EditEvaluationPage`)**: Ripristinato il pulsante flottante (`<ion-fab>` con `<ion-fab-button>` e icona `save` in basso a destra con `z-index: 9999`) e aggiunto anche il pulsante "Salva" nella toolbar superiore in `EvaluationDialogPage` ed `EditEvaluationPage`.

## [3.7.2] - 2026-11-30

### Risolto
- **Blocco Browser su Selezione Attività in Valutazione (`EvaluationDialogPage`)**: Risolto il loop infinito nell'`effect()` di `EvaluationDialogPage` che ad ogni selezione di un'attività riscriveva incondizionatamente un nuovo riferimento oggetto nel signal `evaluationModel`, mandando in blocco il tab di Chrome. Ora l'auto-compilazione della descrizione avviene solo al cambio effettivo di `activityKey` e solo se la descrizione è vuota.

## [3.7.1] - 2026-11-30

### Risolto
- **Visualizzazione Lista Studenti e Provider `ModalController` in `@defer`**: Sostituiti tutti gli import residui di `ModalController`, `ActionSheetController`, `AlertController`, `ToastController` e `IonicModule` provenienti da `@ionic/angular` con `@ionic/angular/standalone` (incluso `ListStudent4classComponent`), risolvendo l'errore runtime `NG0201: No provider found for _ModalController` nei blocchi `@defer` di `ClasseDialogPage`.
- **Contesto di Iniezione Firebase e `effect()` Angular 22**: Eliminate le chiamate a funzioni `@angular/fire/*` fuori dall'injection context in `AuthService`, `AppComponent` e `QueryCondition`, e rimosso il flag deprecato `{ allowSignalWrites: true }` dagli `effect()`.

## [3.7.0] - 2026-11-27

### Aggiunto
- **Direttive Agenti AI (`AGENTS.md`)**: Introdotto il file `AGENTS.md` con le linee guida obbligatorie di allineamento a `CLAUDE.md`, mantenimento dell'architettura Angular >= 22 Pure Signals & Zoneless e aggiornamento sistematico del numero di release ad ogni modifica del codice.

### Modificato
- **Architettura 100% Pure Signals, Zoneless & `OnPush`**:
  - Convertiti tutti gli 82 componenti dell'applicazione a `ChangeDetectionStrategy.OnPush` (eliminato `ChangeDetectionStrategy.Eager`).
  - Rimossi tutti gli utilizzi manuali di `ChangeDetectorRef` (`detectChanges()`, `markForCheck()`) e convertiti gli `@Output()` residui alla primitiva `output()`.
  - Migrati gli ultimi form residui (`UsersListPage`, `FilterPopupComponent`, `ActivityDetailComponent`) a Signal e Signal Forms (`@angular/forms/signals`), eliminando `ReactiveFormsModule` dall'intero progetto.
  - Unificata la gestione valutazioni su `EvaluationDialogPage` (comprensiva di selezione materia, calcolo voto e popup disabilità) e unificata la cache reattiva in `UsersService`, `ClassiService`, `SubjectService`, `TimetableService` e `ConnectionStatusService`.
  - Completata la migrazione di `AuthService`, `LoginPage` e `main.ts` a `@angular/fire/auth` modulare, rimuovendo `@angular/fire/compat`.

### Rimosso
- **Eliminazione Dead Code e Duplicati**: Rimossi i componenti e servizi duplicati o inutilizzati (`Evaluation4pagesComponent`, `EvaluationPage`, `classes-list.page`, `ValutazioneModel` e i duplicati di `ToasterService`).

## [3.6.1] - 2026-11-16

### Modificato
- **Persistenza e Aggiornamento Automatico Sintesi IA Disabilità**: Il riassunto IA sulla disabilità (`riassuntoDisabilita`) viene ora generato e salvato direttamente sul profilo dello studente in Firestore ad ogni modifica nel tab "Disabilità & PDP" (`UserDialogPage`), con anteprima dedicata e pulsante di rigenerazione manuale nel tab stesso.
- **Regole di Sicurezza Firestore (`userProfiles`)**: Aggiunta la validazione del campo `riassuntoDisabilita` (`<= 5000` caratteri) per consentirne la scrittura a docenti e amministratori sui profili studente, impedendone la modifica da parte degli studenti.

### Risolto
- **Allineamento Dati Disabilità e Cache Utenti nelle Valutazioni**: Sincronizzate le cache in memoria (`usersCache` e `usersOnCache` in `UsersService`) ad ogni aggiornamento o caricamento del profilo, aggiunto il ricaricamento del profilo in `ionViewWillEnter` nelle pagine di valutazione e corretta la propagazione del flag `SSHL` nel tab Disabilità.

## [3.6.0] - 2026-11-15

### Aggiunto
- **Popup Disabilità Studente nelle Valutazioni**: Passando il mouse sul nome dello studente nell'intestazione delle pagine di valutazione (`evaluation4pages`, `evaluations4-student`, `edit-evaluation`) viene mostrato un popup contestuale con i badge di tutela (DVA, DSA, BES, ADHD, SSHL), le note sulla disabilità e i link diretti ai documenti PDP.
- **Sintesi IA Indicazioni Didattiche**: Integrato `StudentDisabilityAiSummaryService` (basato su Firebase AI Logic e Gemini) nel popup disabilità per generare automaticamente un riepilogo puntuale delle misure compensative, dispensative e degli accorgimenti valutativi, con caching multi-livello (`Map` + `sessionStorage`) e fallback locale immediato.
- **Temi Pastello e Selettore Colori di Accento**: Ripristinati da `wodlog` i 6 temi cromatici pastello con mesh gradient e superfici glassmorphism (`Indaco Predefinito`, `🌊 Oceano`, `🌲 Foresta`, `🌅 Tramonto`, `🌸 Rosa Antico`, `🪨 Ardesia`), completi di varianti chiare e scure e selettore dedicato nelle Impostazioni (`ThemeService` e `SettingsPage`).

## [3.5.3] - 2026-10-30

### Aggiunto
- **Conferme Operazioni DB e Messaggi di Errore Esaustivi**: Completato l'audit delle conferme sulle operazioni CRUD su tutto l'applicativo con notifiche toast uniformi, completata l'eliminazione effettiva di utenti e valutazioni dove mancante e introdotta l'utility `formatDbError` per tradurre in italiano tutti i codici di errore Firestore, Auth e rete.

### Risolto
- **Permessi Firestore su Note, Attività e Profili**: Corrette le regole di sicurezza `firestore.rules` e i controlli lato client per permettere ai docenti la scrittura e gestione delle note riservate (studenti e classi), delle attività e degli aggiornamenti consentiti sui profili studente, preservando il principio del privilegio minimo.
- **Durata Predefinita Toast**: Corretto il bug in `ToasterService.presentToast` che chiudeva istantaneamente i toast quando la durata non era specificata esplicitamente.
- **Avviso Modifiche Non Salvate nelle Valutazioni**: Risolto il falso positivo di `pendingChangesGuard` in `EditEvaluationPage` ed `EvaluationDialogPage` che mostrava l'alert di modifiche non salvate subito dopo l'aggiornamento della valutazione sul DB o in presenza di allegati già esistenti.

## [3.5.2] - 2026-10-27

### Aggiunto
- **Colori Rendimento Valutazioni per Attività**: Nella vista elenco delle valutazioni per attività, i voti sono ora visualizzati con badge e indicatori laterali cromatici differenziati che riflettono il rendimento scolastico (verde per $\ge 7$, ambra per [5 - 7[, rosso per $< 5$), con supporto completo alla Dark Mode.
- **Filtri Reattivi con Signal**: Introdotta la ricerca istantanea per nome studente e il filtro per fasce di rendimento tramite chip interattivi, con gestione automatica del contatore e stato vuoto con pulsante di ripristino filtri.

## [3.4.0] - 2026-10-26

### Sicurezza & Risoluzione Vulnerabilità Studente
- **Firestore Security Rules**: Riscritte completamente le regole di sicurezza con modello Least Privilege e Default Deny. Accesso in lettura e scrittura a valutazioni, attività, profili e agende limitato in base al ruolo e all'ownership, proteggendo dati sanitari e documenti PDP.
- **Hardening Cloud Functions**: Aggiunta verifica di autenticazione e ruolo Admin obbligatorio su `setCustomClaims`, `createUser` e `createUserPlus`, prevenendo privilege escalation. Protetto `generateEvaluationPdf` verificando che gli studenti possano scaricare solo le proprie valutazioni.
- **Routing & Ownership Guard**: Introdotto `ownerOrRoleGuard` in Angular per proteggere i profili e le rotte per parametro utente; applicato `roleGuard` a tutte le viste riservate a docenti e segreteria.
- **Bonifica Componenti UI**: Rimosso il `return true` cablato in `Evaluation4StudentComponent.userCanEdit()` e nascosti i pulsanti e le opzioni di modifica/cancellazione agli studenti sia in `ActivityDetailComponent` che in `Evaluation4StudentComponent`.

## [0.0.4] - 2026-09-20

### Aggiunto
- **Nuove Icone Glassmorphism**: Aggiornate tutte le 9 icone principali della dashboard. Generate nuove icone 3D in stile glassmorphism, ora dotate di vera trasparenza (senza background a scacchi).
- **Aggiornamento Riferimenti HTML**: Modificati i file `dashboard-admin.html` e `tutoring.page.html` per l'utilizzo delle nuove icone in formato `.png`.

## [0.0.2] - 2026-09-16

### Aggiunto
- **Miglioramento Importazione Studenti**: Aggiunto uno spinner di caricamento e la chiusura automatica del popup al termine del processo, con svuotamento della lista per confermare l'avvenuto salvataggio.

### Risolto
- **Correzione Importazione Nomi**: Risolto il problema del taglio dei nomi per gli studenti con cognomi composti (es. "Di Maggio") o doppi nomi durante l'importazione massiva da Excel.
- **Correzione Generazione Email**: Rimossi gli spazi dai nomi e cognomi durante la generazione dell'email istituzionale.

## [Unreleased] - 2026-07-11

### Aggiunto
- **Angular 22 Zoneless**: L'intera applicazione è stata aggiornata ad Angular 22, rimuovendo completamente `zone.js`.
- **Signal Forms API**: Rimosso `ReactiveFormsModule` e completata la migrazione chirurgica alla nuova Signal Forms API (`@angular/forms/signals`) per tutti i form e le finestre di dialogo dell'app, incluse la gestione Valutazioni, Attività ed Eventi.
- **Miglioramenti UI e Tema Scuro**: Corretto un problema estetico che rendeva invisibili o difficilmente leggibili le voci del menu di navigazione (sidebar) per le interfacce Utente e Classe quando veniva attivato il Tema Scuro.

## [Precedente] - 2026-06-10
- **Navigazione Rapida Studenti**: Aggiunti i pulsanti "Precedente" e "Successivo" in `evaluations4student` per scorrere rapidamente gli studenti di una classe, migliorando notevolmente il workflow di valutazione continua.
- **Scorciatoia Navigazione**: Introdotto un pulsante per tornare direttamente al pannello classe dalla vista delle valutazioni studente, ottimizzando il flusso di lavoro.
- **Panoramica Globale (Tabellone Voti)**: Creata una nuova schermata a griglia (`class-evaluations-overview`) accessibile dalla lista studenti. Permette di visualizzare le medie della classe a colpo d'occhio e inserire in modo massivo le "proposte di voto finale", con salvataggio diretto nel profilo studente (`UserModel`).
- **Filtro Multi-Materia**: I docenti che insegnano più materie possono ora filtrare le valutazioni per il singolo insegnamento sia nel Tabellone Voti che nella scheda del singolo studente. Le proposte di voto finale tengono traccia della materia, e la selezione della materia viene ricordata scorrendo la classe.
- **Fix UI & Bugfix**:
  - I colori del Tabellone Voti e della lista studenti sono stati ottimizzati per la modalità scura (Dark Mode) sfruttando sfondi in formato RGBA dinamico.
  - Corretto l'uso di ID duplicati nei selettori data di `evaluation4-student` per impedire conflitti UI navigando rapidamente tra gli studenti.

### Modificato
- **Integrazione Tabellone Voti**: Aggiunto un link diretto al Tabellone Voti nel menu laterale della schermata classe.
- **Navigazione Dettaglio Studente**: Nel Tabellone Voti, i nomi degli studenti sono ora cliccabili per accedere direttamente al loro dettaglio valutazioni.
- **Formattazione Voti**: I voti mostrati all'interno dei badge circolari nella lista valutazioni dello studente vengono ora arrotondati a numeri interi per una maggiore chiarezza visiva.

## [Precedente] - 2026-06-06

### Aggiunto
- **Componente `student-avatar`**: Inserimento dell'avatar studente nel pannello `user-dialog` con possibilità di caricare foto su Firebase Storage, visualizzare le iniziali (se nessuna foto è presente) e ritagliare le immagini tramite `ngx-image-cropper`.
- **Componente `student-disability`**: Nuovo tab dedicato "Disabilità & PDP" all'interno del `user-dialog`. Include:
  - Gestione dei chip disabilità (DVA, DSA, BES, ADHD) con gradienti cromatici e animazioni.
  - Elenco dinamico dei Documenti PDP con bottoni azione (apri link, copia link, elimina).
- **Nuovo Layout `user-dialog`**: Sostituite le tab mobili (`<ion-tabs>`) con una sidebar laterale responsiva che divide l'interfaccia in 4 sezioni principali: Generalità, Disabilità & PDP, Note, Valutazioni.

### Modificato
- **`user-generalities2`**: Rimosse le sezioni relative a disabilità e documenti PDP. Il form è stato riprogettato con un layout a griglia (`<ion-grid>`) a due colonne per migliorare l'usabilità desktop e tablet.
- **`reserved-notes4student`**: Restyling completo dell'interfaccia:
  - Categorie implementate tramite bottoni (chip) interattivi con un tema cromatico specifico (Comportamento, Profitto, Comunicazione Famiglia, Salute, Altro).
  - Ricerca Full-Text implementata direttamente lato client (tramite signal `computed`) che estende i filtri a testo, categorie, URL degli allegati e data di creazione.
  - Le note ora vengono visualizzate con un layout a card verticali arricchite da un bordo sinistro colorato a seconda della categoria.
- **`evaluation4-student`**: Completa rivisitazione in chiave moderna delle valutazioni:
  - Le valutazioni appaiono con un layout a card compatte e orizzontali.
  - Implementato un sistema di "Badge Score" visivo per i voti: verde (`>= 0.7`), arancione (`>= 0.5` e `< 0.7`) e rosso (`< 0.5`).
  - Materie, attività, e griglie sono evidenziate con meta-tag visivi e gli allegati con chip cliccabili.
- Pulizia del codice e rimozione dei `console.log` residui per i componenti legati all'`user-dialog`.

### Risolto
- Risolto un bug di sincronizzazione reattiva all'interno di `student-disability` legato all'uso del nuovo `input()` di Angular in combinazione con `ngOnChanges` (sostituito da un `effect()`).
- Risolto un problema di visibilità del testo nel menu di navigazione laterale in `class-dialog` e `user-dialog` quando è impostato il tema scuro.
- Corretto il selettore CSS in `class-dialog` per applicare correttamente lo stile di "voce attiva" (`ion-item`).
