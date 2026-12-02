# AGENTS.md — Direttive Obbligatorie per gli Agenti AI (schoolDiary)

Questo documento definisce le regole architetturali, comportamentali e di rilascio **obbligatorie** per qualsiasi agente AI che analizzi o modifichi il codice del progetto **schoolDiary**.

---

## 1. Specifiche Architetturali: Angular >= 22, Pure Signals & Zoneless

L'applicazione è basata su **Angular >= 22** e **Ionic 8 Standalone** in architettura completamente **Zoneless** (`provideZonelessChangeDetection()`). Ogni modifica o nuova funzionalità **DEVE** rispettare rigorosamente i seguenti vincoli:

1. **Zoneless Change Detection & `OnPush`**:
   - L'applicazione gira **senza `Zone.js`**. Non fare mai affidamento sul monkey-patching di eventi asincroni (`setTimeout`, `Promise`, XHR) per innescare l'aggiornamento della UI.
   - **Tutti** i componenti devono dichiarare esplicitamente `changeDetection: ChangeDetectionStrategy.OnPush` (è vietato `ChangeDetectionStrategy.Eager` o `Default`).
   - È **vietato** introdurre `Zone.js` o forzare il ciclo di vita con workaround manuali (`ChangeDetectorRef.detectChanges()`, `markForCheck()`, `ApplicationRef.tick()`) al posto dello stato reattivo basato su Signal.
2. **Pure Signals Architecture**:
   - Tutto lo stato dei componenti e dei servizi condivisi deve essere modellato tramite **Pure Signals** (`signal()`, `computed()`, `effect()`, `input()`, `output()`, `model()`, `viewChild()`, `toSignal()`).
   - Le trasformazioni, i filtri e gli ordinamenti dei dati per la UI devono essere espressi tramite `computed()` puri anziché ricalcoli imperativi nei metodi del template o pipe impure.
   - Nei servizi condivisi lo stato reattivo deve essere esposto tramite `signal()` / `computed()` invece di `BehaviorSubject` o `Subject`.
3. **Signal Forms (`@angular/forms/signals`)**:
   - Tutti i form devono utilizzare la **Signal Forms API** (`form`, `schema`, `FormField`, `FormRoot`, `required`, `email`, `minLength`, `maxLength`, `pattern` da `@angular/forms/signals`) o binding reattivi su `signal()` / `model()`.
   - È **vietato** introdurre `ReactiveFormsModule`, `FormGroup`, `FormBuilder` o `FormControl`.
4. **Standalone & Control Flow Moderno**:
   - Tutti i componenti, direttive e pipe devono essere `standalone: true` (nessun `NgModule` né `IonicModule.forRoot()`).
   - Nei template HTML utilizzare esclusivamente il **Control Flow nativo** (`@if`, `@else`, `@for (...; track ...)`, `@switch`, `@empty`) al posto di `*ngIf`, `*ngFor`, `*ngSwitch`.
   - Importare nei componenti solo gli elementi di `@ionic/angular/standalone` effettivamente usati nel template (zero warning `NG8113`) e usare `inject()` per la Dependency Injection.
5. **Firebase Modulare**:
   - Utilizzare esclusivamente le API modulari tree-shakable di `@angular/fire/*` (`@angular/fire/auth`, `@angular/fire/firestore`, `@angular/fire/functions`, `@angular/fire/storage`, `@angular/fire/messaging`, `firebase/ai`).
   - È **vietato** usare `@angular/fire/compat/*` o `firebase/compat/*`.
   - Ogni listener realtime (`onSnapshot`) deve restituire e invocare la propria funzione di `unsubscribe` alla distruzione del componente (`ngOnDestroy` / `DestroyRef`).

---

## 2. Rispetto Obbligatorio delle Specifiche di `CLAUDE.md`

Devono essere sempre applicate e rispettate tutte le linee guida comportamentali definite in [docs/CLAUDE.md](docs/CLAUDE.md):

@[CLAUDE.md](docs/CLAUDE.md)

In sintesi operativa:
- **1. Think Before Coding**: Esplicita le assunzioni, non nascondere ambiguità e chiedi chiarimenti prima di implementare se esistono più interpretazioni.
- **2. Simplicity First**: Scrivi il minimo codice necessario per risolvere il problema richiesto, senza astrazioni speculative o sovra-ingegnerizzazione.
- **3. Surgical Changes**: Modifica solo ciò che è strettamente necessario alla richiesta; rimuovi gli import/simboli resi inutilizzati dalle tue modifiche.
- **4. Goal-Driven Execution**: Definisci criteri di verifica chiari (build, test unitari) e verifica sempre il risultato prima di concludere.

---

## 3. Aggiornamento Obbligatorio del Numero di Release dell'App

**REGOLA TASSATIVA**: Ogni volta che viene modificato il codice sorgente dell'applicazione (`src/`, `functions/` o `firestore.rules`), **DEVE** essere aggiornato il numero di release dell'app prima di considerare completato il task:

1. **Incremento Versione in `package.json` e `ngsw-config.json`**:
   - Aggiornare sempre il campo `"version"` nel file [package.json](package.json) e `"appData.version"` in [ngsw-config.json](ngsw-config.json) seguendo lo standard **Semantic Versioning** (`MAJOR.MINOR.PATCH`):
     - `PATCH` (`x.y.Z+1`): bugfix, rifiniture UI/UX, refactoring interni o pulizie del codice.
     - `MINOR` (`x.Y+1.0`): nuove funzionalità retrocompatibili.
     - `MAJOR` (`X+1.0.0`): modifiche architetturali o breaking changes.
2. **Aggiornamento Obbligatorio della Pagina di Changelog In-App e di `CHANGELOG.md`**:
   - Ogni modifica al codice sorgente o incremento di versione **DEVE** essere documentato contestualmente sia in [CHANGELOG.md](CHANGELOG.md) sia nella pagina in-app [src/app/pages/changelog/changelog.page.html](src/app/pages/changelog/changelog.page.html).
   - In [src/app/pages/changelog/changelog.page.html](src/app/pages/changelog/changelog.page.html), aggiungere sempre una nuova `<ion-card>` in cima a `.changelog-container` con:
     - badge della versione (`<ion-badge>`) e data corrente;
     - titolo sintetico e descrizione chiara in italiano delle novità/correzioni;
     - eventuale lista `<ion-list>` con icone registrate in [src/app/pages/changelog/changelog.page.ts](src/app/pages/changelog/changelog.page.ts) tramite `addIcons()` (registrando eventuali nuove icone usate);
     - escape obbligatorio di ogni carattere `@` testuale nel template HTML come `&#64;` per prevenire errori di compilazione Angular (`NG5002`).
   - Nessun task che modifica l'applicazione può considerarsi concluso se la pagina di changelog in-app non riflette l'ultima versione rilasciata.
