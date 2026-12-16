/* ============================================================================
 * taskflow-i18n.js — Traduction de l'interface TaskFlow (Übersetzung der Oberfläche)
 * ----------------------------------------------------------------------------
 * SOURCE UNIQUE, inlinee AVANT taskflow-core.js dans chaque widget par
 * scripts/build-taskflow.js (meme bloc <taskflow-core>). Ne pas editer la copie
 * inlinee : editer CE fichier puis lancer `npm run build:taskflow`.
 *
 * Principe : le code des widgets reste ecrit en francais (texte source). Ce module
 * traduit ce qui est AFFICHE, sans toucher aux donnees ni aux identifiants Grist :
 *   - noeuds texte et attributs visibles (title, placeholder, aria-label, alt,
 *     data-tip) du document, au chargement puis a chaque changement du DOM
 *     (MutationObserver) ;
 *   - alert / confirm / prompt ;
 *   - noms de mois et de jours : TF_I18N.months / days / locale, appeles par les
 *     widgets la ou ils formatent une date (recherche `TF_I18N.` dans les .html).
 *
 * Langue : allemand par defaut ; francais reactivable.
 *   - URL `?lang=fr` ou `?lang=de` (prioritaire, non memorise) ;
 *   - sinon localStorage `taskflow_lang` (partage par tous les widgets de la page) ;
 *   - sinon 'de'.
 * En francais, rien n'est traduit : comportement d'origine strictement identique.
 *
 * Dictionnaire : cle = texte francais tel qu'affiche (espaces normalises,
 * apostrophe typographique ramenee a '), valeur = allemand. Une cle contenant
 * {0}, {1}… est un MOTIF : chaque {n} capture un morceau variable, reutilisable
 * (dans n'importe quel ordre, ou pas du tout) dans la traduction.
 * Un texte inconnu reste tel quel (jamais d'erreur).
 * ========================================================================== */
const TF_I18N = (function () {
    'use strict';

    const STORAGE_KEY = 'taskflow_lang';
    const LANGS = { de: 'Deutsch', fr: 'Français' };
    const DEFAULT_LANG = 'de';

    function detectLang() {
        try {
            const p = new URLSearchParams(location.search).get('lang');
            if (p && LANGS[p]) return p;
        } catch (e) { /* hors navigateur */ }
        try {
            const s = localStorage.getItem(STORAGE_KEY);
            if (s && LANGS[s]) return s;
        } catch (e) { /* stockage bloque */ }
        return DEFAULT_LANG;
    }
    let lang = (typeof location !== 'undefined') ? detectLang() : DEFAULT_LANG;

    /* ----- Calendrier --------------------------------------------------------- */
    const CAL = {
        fr: {
            locale: 'fr-FR',
            monthsLong: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
            monthsShort: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
            monthsAbbr: ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'],
            daysLong: ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
            daysShort: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
        },
        de: {
            locale: 'de-DE',
            monthsLong: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
            monthsShort: ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'],
            monthsAbbr: ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'],
            daysLong: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
            daysShort: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa']
        }
    };
    const cal = () => CAL[lang] || CAL.fr;
    function locale() { return cal().locale; }
    // form : 'long' (Janvier) | 'short' (janv.) | 'abbr' (Jan)
    function months(form) { return (form === 'short' ? cal().monthsShort : form === 'abbr' ? cal().monthsAbbr : cal().monthsLong).slice(); }
    // form : 'long' (Dimanche) | 'short' (Dim). Index 0 = dimanche (comme Date.getDay()).
    function days(form) { return (form === 'long' ? cal().daysLong : cal().daysShort).slice(); }
    /* ----- Moteur de traduction ---------------------------------------------- */
    const norm = (s) => String(s).replace(/[  \s]+/g, ' ').replace(/[’ʼ]/g, "'").trim();
    let exact = null;      // Map cle normalisee -> traduction
    let patterns = null;   // [{ re, out, need }]
    const cache = new Map();

    function compile() {
        exact = new Map();
        patterns = [];
        const dict = DICT[lang] || {};
        for (const k of Object.keys(dict)) {
            const key = norm(k);
            if (!/\{\d+\}/.test(key)) { exact.set(key, dict[k]); continue; }
            const parts = key.split(/(\{\d+\})/);
            let src = '^', need = '', letters = 0;
            const order = [];
            for (const p of parts) {
                const m = /^\{(\d+)\}$/.exec(p);
                if (m) { src += '(.*?)'; order.push(+m[1]); }
                else { src += p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); if (p.length > need.length) need = p; letters += (p.match(/\p{L}/gu) || []).length; }
            }
            if (letters < 3 || need.trim().length < 2) continue; // motif trop vague
            patterns.push({ re: new RegExp(src + '$'), out: dict[k], order: order, need: need });
        }
        // Motifs les plus precis d'abord
        patterns.sort((a, b) => b.need.length - a.need.length);
        cache.clear();
    }

    function lookup(core) {
        const hit = exact.get(core);
        if (hit !== undefined) return hit;
        // Meme texte avec une majuscule initiale differente
        const lc = core.charAt(0).toLowerCase() + core.slice(1);
        const uc = core.charAt(0).toUpperCase() + core.slice(1);
        if (lc !== core && exact.has(lc)) { const v = exact.get(lc); return v.charAt(0).toUpperCase() + v.slice(1); }
        if (uc !== core && exact.has(uc)) { const v = exact.get(uc); return core.charAt(0) === lc.charAt(0) && /^[A-ZÄÖÜ]/.test(v) && !/^[A-ZÄÖÜ][a-zäöüß]+[A-Z]/.test(v) ? v : v; }
        return undefined;
    }
    function viaPattern(core, depth) {
        depth = depth || 0;
        for (const p of patterns) {
            if (core.indexOf(p.need) < 0) continue;
            const m = p.re.exec(core);
            if (!m) continue;
            const vals = {};
            p.order.forEach((n, i) => {
                const v = m[i + 1];
                const t = v && /\p{L}/u.test(v) ? inner(norm(v), depth + 1) : undefined;
                vals[n] = t !== undefined ? t : v;
            });
            return p.out.replace(/\{(\d+)\}/g, (x, n) => (vals[n] !== undefined ? vals[n] : ''));
        }
        return undefined;
    }

    // Traduction d'un morceau (capture d'un motif) : exact, puis motif (2 niveaux au plus), puis affixes.
    function inner(core, depth) {
        let r = lookup(core);
        if (r === undefined && depth < 2) r = viaPattern(core, depth);
        if (r === undefined) {
            const m = /^([^\p{L}]*)([\s\S]*?\p{L})([^\p{L}]*)$/u.exec(core);
            if (m && (m[1] || m[3])) { const c = lookup(m[2]); if (c !== undefined) r = m[1] + c + m[3]; }
        }
        return r;
    }
    // Traduit une chaine affichee. Retourne la chaine d'origine si rien n'est connu.
    function t(text) {
        if (lang === 'fr' || text == null) return text;
        const s = String(text);
        if (!/\p{L}/u.test(s)) return s;
        if (cache.has(s)) return cache.get(s);
        if (!exact) compile();
        const lead = /^\s*/.exec(s)[0], trail = /\s*$/.exec(s)[0];
        const core = norm(s);
        let r = lookup(core);
        if (r === undefined) r = viaPattern(core);
        if (r === undefined) {
            // Affixes non alphabetiques (puces, nombres, ponctuation, emoji) : « (3) Tâches : » -> traduit le coeur
            const m = /^([^\p{L}]*)([\s\S]*?\p{L})([^\p{L}]*)$/u.exec(core);
            if (m && (m[1] || m[3])) {
                let c = lookup(m[2]);
                if (c === undefined) c = viaPattern(m[2]);
                if (c !== undefined) r = m[1] + c + m[3];
            }
        }
        const out = r === undefined ? s : lead + r + trail;
        if (cache.size > 8000) cache.clear();
        cache.set(s, out);
        return out;
    }
    // Remplace {0}, {1}… dans une chaine deja traduite : TF_I18N.fmt(t('…{0}…'), x)
    function fmt(s) { const a = arguments; return String(s).replace(/\{(\d+)\}/g, (x, n) => (a[+n + 1] !== undefined ? a[+n + 1] : x)); }

    /* ----- Traduction du DOM -------------------------------------------------- */
    const ATTRS = ['title', 'placeholder', 'aria-label', 'alt', 'data-tip'];
    // TEXTAREA n'est pas ecarte : son placeholder se traduit, son contenu (saisie) jamais (voir doText).
    const SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, NOSCRIPT: 1 };
    const SKIP_SEL = 'script,style,textarea,code,pre,[contenteditable],[translate="no"],.notranslate';
    function skipEl(el) {
        return !!SKIP_TAGS[el.tagName] || el.hasAttribute('contenteditable') || el.getAttribute('translate') === 'no' ||
            (el.classList && el.classList.contains('notranslate'));
    }
    function doText(n) {
        const v = n.data;
        if (!v || !/\p{L}/u.test(v)) return;
        const p = n.parentElement;
        if (p && p.closest(SKIP_SEL)) return;
        const r = t(v);
        if (r !== v) n.data = r;
    }
    function doAttrs(el) {
        for (let i = 0; i < ATTRS.length; i++) {
            const a = ATTRS[i];
            const v = el.getAttribute(a);
            if (!v) continue;
            const r = t(v);
            if (r !== v) el.setAttribute(a, r);
        }
        if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && el.value) {
            const r = t(el.value);
            if (r !== el.value) el.value = r;
        }
    }
    function translateTree(root) {
        if (!root || lang === 'fr') return;
        if (root.nodeType === 3) { doText(root); return; }
        if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
        if (root.nodeType === 1) { if (skipEl(root) || (root.parentElement && root.parentElement.closest(SKIP_SEL))) return; doAttrs(root); }
        const w = document.createTreeWalker(root, 5 /* SHOW_ELEMENT | SHOW_TEXT */, {
            acceptNode: (n) => (n.nodeType === 1 && skipEl(n) ? 2 /* REJECT */ : 1 /* ACCEPT */)
        });
        let n;
        while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
    }
    let observer = null;
    function start() {
        if (lang === 'fr' || typeof document === 'undefined' || typeof MutationObserver === 'undefined') return;
        if (observer) return;
        try { document.documentElement.setAttribute('lang', lang); } catch (e) { /* rien */ }
        translateTree(document.documentElement);
        observer = new MutationObserver((muts) => {
            for (const m of muts) {
                if (m.type === 'childList') m.addedNodes.forEach(translateTree);
                else if (m.type === 'characterData') doText(m.target);
                else if (m.type === 'attributes' && m.target.nodeType === 1 && !m.target.closest(SKIP_SEL)) {
                    const v = m.target.getAttribute(m.attributeName);
                    if (v) { const r = t(v); if (r !== v) m.target.setAttribute(m.attributeName, r); }
                }
            }
        });
        observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
        // Boites natives
        ['alert', 'confirm'].forEach((fn) => {
            const orig = window[fn];
            if (typeof orig !== 'function' || orig.__tfI18n) return;
            const w = function (msg) { return orig.call(window, t(msg)); };
            w.__tfI18n = true;
            window[fn] = w;
        });
        if (typeof window.prompt === 'function' && !window.prompt.__tfI18n) {
            const op = window.prompt;
            const wp = function (msg, def) { return op.call(window, t(msg), def); };
            wp.__tfI18n = true;
            window.prompt = wp;
        }
    }

    /* ----- Choix de la langue ------------------------------------------------- */
    function getLang() { return lang; }
    function setLang(l) {
        if (!LANGS[l]) return;
        try { localStorage.setItem(STORAGE_KEY, l); } catch (e) { /* rien */ }
        if (l === lang) return;
        // Retirer ?lang= de l'URL pour que le choix memorise s'applique.
        try {
            const u = new URL(location.href);
            if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); location.replace(u.toString()); return; }
        } catch (e) { /* rien */ }
        location.reload();
    }
    // Champ du menu Affichage (format de TF.ui.displayMenu : { label, html }).
    // translate="no" : le nom de chaque langue s'ecrit dans sa propre langue.
    function langField() {
        const opts = Object.keys(LANGS).map(k => '<option value="' + k + '"' + (k === lang ? ' selected' : '') + '>' + LANGS[k] + '</option>').join('');
        return { label: 'Langue', html: '<select id="langSelect" translate="no" onchange="TF_I18N.setLang(this.value)" title="Langue / Sprache">' + opts + '</select>' };
    }

    /* ======================================================================
     * DICTIONNAIRE FR -> DE
     * ====================================================================== */
    const DICT = { de: {
        // __DICT_DE_BEGIN__ (cle = francais affiche, valeur = allemand)
        "— Aucun filtre —": "— Kein Filter —",
        "— Tâche racine —": "— Oberste Ebene —",
        ", le": ", die",
        ": chacun n'edite que": ": Jede Person bearbeitet nur",
        ": l'": ": die",
        ": modifiables par les": ": bearbeitbar durch die",
        ". Chacun garde la main sur ce qui le concerne ; lecture seule ailleurs.": ". Jede Person behält die Kontrolle über ihre eigenen Daten; sonst nur Lesezugriff.",
        ". Que faire ?": ". Was tun?",
        "· {0}% de la capacité": "· {0} % der Kapazität",
        "· = aucune charge": "· = keine Auslastung",
        "· = complet / en surcharge": "· = voll / überlastet",
        "· allocation éditable": "· Zuteilung bearbeitbar",
        "· capacité": "· Kapazität",
        "· capacité {0}h ({1}%)": "· Kapazität {0} h ({1} %)",
        "· feuilles uniquement": "· nur Blattaufgaben",
        "» (marge = notion globale) — vue Prévu rétablie": "“ (Reserve = globale Größe) — Ansicht „Geplant“ wiederhergestellt",
        "» de": "“ von",
        "» doit être une couleur #RRGGBB.": "“ muss eine Farbe im Format #RRGGBB sein.",
        "(% de la capacité sur la durée)": "(% der Kapazität über die Dauer)",
        "(= prévu) pour les tâches clôturées sans temps": "(= geplant) für abgeschlossene Aufgaben ohne erfasste Zeit",
        "(chaine_chefs) et": "(chaine_chefs) und",
        "(Feuille de temps)": "(Stundenzettel)",
        "(Feuille de temps) — heures placées dans leur période réelle": "(Stundenzettel) — Stunden im tatsächlichen Zeitraum verbucht",
        "(heures)": "(Stunden)",
        "(modifiée)": "(geändert)",
        "{0} · {1} h cette {2}": "{0} · {1} h in dieser {2}",
        "{0} actives / {1} total": "{0} aktiv / {1} gesamt",
        "{0} adresses proposées. Flèches haut et bas pour parcourir, Entrée pour choisir.": "{0} Adressvorschläge. Mit Pfeil hoch/runter blättern, mit Enter auswählen.",
        "{0} filtre(s) retiré(s) : élément supprimé": "{0} Filter entfernt: Element gelöscht",
        "{0} h alloué{1}": "{0} h zugeteilt",
        "{0} j d'avance": "{0} T Vorsprung",
        "{0} les dates de {1}{2} j": "{0} die Termine um {1}{2} T",
        "{0} sous-tâches": "{0} Unteraufgaben",
        "{0} sur {1}": "{0} von {1}",
        "{0} tâche(s) initialisée(s).": "{0} Aufgabe(n) initialisiert.",
        "{0} tâche(s) sans charge mais avec estimation + assignés. Répartir l'estimation ÷ nb assignés ?": "{0} Aufgabe(n) ohne Aufwand, aber mit Schätzung und Zuständigen. Schätzung ÷ Anzahl Zuständige verteilen?",
        "{0} tâches supprimées": "{0} Aufgaben gelöscht",
        "{0}j retard": "{0} T Verzug",
        "{0}Marge cette {1} : {2}.": "{0}Reserve in dieser {1}: {2}.",
        "{1}% de la capacité": "{1} % der Kapazität",
        "{13} · {14} h — cliquer pour l'aperçu": "{13} · {14} h — klicken für Vorschau",
        "{2}/{3} terminées": "{2}/{3} erledigt",
        "{2}% consommé": "{2} % verbraucht",
        "{3} h allouée{4}": "{3} h zugeteilt",
        "{6} · {7} tâche{8}": "{6} · {7} Aufgabe(n)",
        "% capacité": "% Kapazität",
        "% complété": "% erledigt",
        "% consommé": "% verbraucht",
        "% de la capacité": "% der Kapazität",
        "→ Bloque :": "→ Blockiert:",
        "↔ Ajuster dates": "↔ Termine anpassen",
        "↳ Feuilles uniquement": "↳ Nur Blattaufgaben",
        "+ Ajouter": "+ Hinzufügen",
        "+ Ajouter une tache...": "+ Aufgabe hinzufügen …",
        "+ Nouvelle tâche": "+ Neue Aufgabe",
        "+ Sous-tâche": "+ Unteraufgabe",
        "+{0} j de retard": "+{0} T Verzug",
        "> 85% capacité": "> 85 % Kapazität",
        "◀ Réduire": "◀ Einklappen",
        "○ Aucune charge —": "○ Keine Auslastung —",
        "● Proche de la limite —": "● Nahe am Limit —",
        "● Proche de la limite — {0}% · marge {1} h": "● Nahe am Limit — {0} % · Reserve {1} h",
        "⚙ Modifier le dashboard": "⚙ Dashboard bearbeiten",
        "⚠ {0} cellule{1} en surcharge": "⚠ {0} Zelle(n) überlastet",
        "⚠ {0} tâche{1} chargée{2} sans dates — non planifiée{3}": "⚠ {0} Aufgabe(n) mit Aufwand, aber ohne Termine — nicht eingeplant",
        "⚠ {0} tâche{1} chargée{2} sans dates — non planifiée{3}.": "⚠ {0} Aufgabe(n) mit Aufwand, aber ohne Termine — nicht eingeplant.",
        "✓ aucune surcharge sur la fenêtre": "✓ keine Überlastung im Zeitfenster",
        "✓ Charge maîtrisée —": "✓ Auslastung im Rahmen —",
        "✓ Charge maîtrisée — {0}% · marge {1} h": "✓ Auslastung im Rahmen — {0} % · Reserve {1} h",
        "✓ Clôturée le": "✓ Abgeschlossen am",
        "✓ Clôturée le {1}{2}": "✓ Abgeschlossen am {1}{2}",
        "✕ Terminer": "✕ Fertig",
        "1 adresse proposée. Flèche bas puis Entrée pour la choisir.": "1 Adressvorschlag. Pfeil runter und Enter zum Auswählen.",
        "2 Sem": "2 Wo.",
        "3 Mois": "3 Monate",
        "5 Jours": "5 Tage",
        "6 Mois": "6 Monate",
        "À faire": "Zu erledigen",
        "à temps": "pünktlich",
        "A valider": "Freizugeben",
        "À venir 14j": "Nächste 14 T",
        "Abandonner": "Verwerfen",
        "Abandonner la création ?": "Erstellung verwerfen?",
        "Action": "Aktion",
        "Actions": "Aktionen",
        "Activer l'annuaire (creer la table Entites)": "Verzeichnis aktivieren (Tabelle Entites anlegen)",
        "Activer la feuille de temps": "Stundenzettel aktivieren",
        "Activer les portefeuilles": "Portfolios aktivieren",
        "Actives": "Aktiv",
        "Actives (non terminées)": "Aktiv (nicht erledigt)",
        "Actualiser": "Aktualisieren",
        "Adresse choisie :": "Gewählte Adresse:",
        "Adresses proposées": "Adressvorschläge",
        "adresses proposées. Flèches haut et bas pour parcourir, Entrée pour choisir.": "Adressvorschläge. Mit Pfeil hoch/runter blättern, mit Enter auswählen.",
        "Affichage": "Darstellung",
        "Agenda": "Kalender",
        "agent": "Mitarbeitenden",
        "Agent": "Mitarbeitende/r",
        "Ajouter": "Hinzufügen",
        "Ajouter un participant": "Teilnehmende hinzufügen",
        "Ajouter un tag": "Tag hinzufügen",
        "Ajouter un tag...": "Tag hinzufügen …",
        "Ajouter...": "Hinzufügen …",
        "Ajuster ▸": "Anpassen ▸",
        "Ajuster la vue aux tâches": "Ansicht an Aufgaben anpassen",
        "Ajustez heures, dates ou assignation.": "Passen Sie Stunden, Termine oder Zuweisung an.",
        "Aligner les dates du parent sur min/max des descendants": "Termine der übergeordneten Aufgabe an Min./Max. der Unteraufgaben ausrichten",
        "Allouer en": "Zuteilen in",
        "An": "Jahr",
        "Analyse besoins": "Bedarfsanalyse",
        "Analyste": "Analyst/in",
        "Année": "Jahr",
        "annuaire actif": "Verzeichnis aktiv",
        "Annuler": "Abbrechen",
        "août": "Aug.",
        "Août": "August",
        "API backend": "Backend-API",
        "API v2": "API v2",
        "App Mobile": "Mobile App",
        "Application :": "Anwendung:",
        "Application TaskFlow — manifest principal": "TaskFlow-Anwendung — Hauptmanifest",
        "Application...": "Wird angewendet …",
        "Applique les droits de toute la suite (qui peut modifier quoi),": "Wendet die Rechte der gesamten Suite an (wer was ändern darf),",
        "Appliquer": "Anwenden",
        "Artefact #{0} non trouvé": "Artefakt #{0} nicht gefunden",
        "Artefacts": "Artefakte",
        "assigné": "zugewiesen",
        "Assigné": "Zuständig",
        "Assigner un membre": "Mitglied zuweisen",
        "assignes": "Zuständigen",
        "Assignés": "Zuständige",
        "au-dessus de la capacité ({1} h)": "über der Kapazität ({1} h)",
        "Aucun artefact assigné à la route": "Kein Artefakt der Route zugeordnet",
        "Aucun artefact assigné à la route {0}": "Kein Artefakt der Route {0} zugeordnet",
        "Aucun descendant avec dates": "Keine Unteraufgabe mit Terminen",
        "Aucun événement — cliquez un jour pour en créer un": "Keine Termine — klicken Sie auf einen Tag, um einen anzulegen",
        "Aucun événement ne correspond aux filtres": "Kein Termin entspricht den Filtern",
        "Aucun membre": "Kein Mitglied",
        "Aucun membre actif": "Kein aktives Mitglied",
        "Aucun membre dans la table Team": "Keine Mitglieder in der Tabelle Team",
        "Aucun membre Team": "Keine Team-Mitglieder",
        "Aucun moyen d'interroger le réseau.": "Keine Netzwerkabfrage möglich.",
        "Aucun projet": "Kein Projekt",
        "Aucun projet actif": "Kein aktives Projekt",
        "Aucun projet n'est rattaché à un portefeuille — tout apparaît sous « Sans portefeuille ». Affectez vos projets dans la table": "Kein Projekt ist einem Portfolio zugeordnet — alles erscheint unter „Ohne Portfolio“. Ordnen Sie Ihre Projekte in der Tabelle zu:",
        "Aucun résultat": "Keine Ergebnisse",
        "aucun texte lisible sur l'action": "kein lesbarer Text auf der Aktion",
        "aucun texte lisible sur l'action {0}": "kein lesbarer Text auf der Aktion {0}",
        "Aucune": "Keine",
        "Aucune adresse proposée : elle sera enregistrée telle que vous l'avez saisie.": "Kein Adressvorschlag: Die Adresse wird so gespeichert, wie Sie sie eingegeben haben.",
        "Aucune application trouvée dans la table Artefacts": "Keine Anwendung in der Tabelle Artefacts gefunden",
        "Aucune autre table dans ce document": "Keine weitere Tabelle in diesem Dokument",
        "Aucune charge datée à planifier": "Kein terminierter Aufwand zu planen",
        "Aucune dépendance — liez des tâches amont via le panneau d'une tâche.": "Keine Abhängigkeiten — verknüpfen Sie Vorgänger über das Aufgabenfenster.",
        "Aucune donnée": "Keine Daten",
        "Aucune échéance proche": "Keine anstehenden Fälligkeiten",
        "Aucune entite d'organisation.": "Keine Organisationseinheit.",
        "Aucune feuille de ton equipe pour l'instant.": "Noch keine Stundenzettel deines Teams.",
        "Aucune indisponibilité.": "Keine Abwesenheiten.",
        "aucune marge dans l'équipe": "keine Reserve im Team",
        "Aucune sous-tâche. Décomposez cette tâche en étapes planifiables.": "Keine Unteraufgaben. Zerlegen Sie diese Aufgabe in planbare Schritte.",
        "Aucune table de tâches dans ce document": "Keine Aufgabentabelle in diesem Dokument",
        "Aucune tâche": "Keine Aufgaben",
        "Aucune tâche {0} sur cette période.": "Keine Aufgaben {0} in diesem Zeitraum.",
        "Aucune tâche à initialiser (estimation + assignés requis, charge vide).": "Keine Aufgabe zu initialisieren (Schätzung + Zuständige nötig, Aufwand leer).",
        "Aucune tâche à planifier": "Keine Aufgaben zu planen",
        "Aucune tâche datée sur cette fenêtre.": "Keine terminierte Aufgabe in diesem Zeitfenster.",
        "Aucune tâche n'a de dates": "Keine Aufgabe hat Termine",
        "Aucune tâche ne correspond": "Keine passende Aufgabe",
        "Aucune tâche ne correspond aux filtres ou à la recherche.": "Keine Aufgabe entspricht den Filtern oder der Suche.",
        "Aucune tâche planifiée ne correspond à la recherche.": "Keine geplante Aufgabe entspricht der Suche.",
        "Aucune tâche planifiée ne passe les filtres actifs : retirez-en un ci-dessus.": "Keine geplante Aufgabe passt zu den aktiven Filtern: Entfernen Sie oben einen Filter.",
        "Aucune tâche sur cette période": "Keine Aufgaben in diesem Zeitraum",
        "Aucune tache. Ajoute-en une ci-dessous.": "Keine Aufgaben. Füge unten eine hinzu.",
        "aucune valeur conforme pour «": "kein gültiger Wert für „",
        "aucune valeur conforme pour « {0} »": "kein gültiger Wert für „{0}“",
        "Aucune valeur conforme pour une variable : thème refusé :": "Kein gültiger Wert für eine Variable: Design abgelehnt:",
        "Aucune valeur conforme pour une variable : thème refusé : {0}": "Kein gültiger Wert für eine Variable: Design abgelehnt: {0}",
        "Aucune vue": "Keine Ansicht",
        "Auj.": "Heute",
        "Aujourd'hui": "Heute",
        "avec sa sous-tâche": "mit ihrer Unteraufgabe",
        "avec ses": "mit ihren",
        "avec ses {0} sous-tâches": "mit ihren {0} Unteraufgaben",
        "Avril": "April",
        "Barres": "Balken",
        "Basse": "Niedrig",
        "Bloque :": "Blockiert:",
        "Cahier des charges": "Lastenheft",
        "Calendrier": "Kalender",
        "Cap./sem": "Kap./Wo.",
        "Capacite": "Kapazität",
        "Capacité & disponibilités": "Kapazität & Verfügbarkeit",
        "Capacité & indisponibilités": "Kapazität & Abwesenheiten",
        "capacité disponible (plus vert = plus de marge)": "verfügbare Kapazität (grüner = mehr Reserve)",
        "Capacité équipe": "Teamkapazität",
        "Capacité hebdomadaire": "Wochenkapazität",
        "capacité réduite": "reduzierte Kapazität",
        "Capacité/sem": "Kapazität/Woche",
        "caractères pour chercher.": "Zeichen ein, um zu suchen.",
        "Ce qui a été saisi sera perdu.": "Die Eingaben gehen verloren.",
        "Ce qui sera pose (apercu exact)": "Was gesetzt wird (genaue Vorschau)",
        "Cette tâche a": "Diese Aufgabe hat",
        "Cette tâche a {0}. Que faire ?": "Diese Aufgabe hat {0}. Was tun?",
        "Changer la couleur du membre": "Farbe des Mitglieds ändern",
        "Changer la couleur du projet": "Farbe des Projekts ändern",
        "Charge": "Aufwand",
        "Charge (h)": "Aufwand (h)",
        "Charge agregee par unite, periode courante — detail temporel par personne dans le widget Plan": "Aufwand je Einheit, aktueller Zeitraum — zeitliche Details pro Person im Widget Plan",
        "Charge équipe": "Teamauslastung",
        "charge OK": "Auslastung OK",
        "charge OK (< 85%)": "Auslastung OK (< 85 %)",
        "Charge par personne": "Aufwand pro Person",
        "chargée": "mit Aufwand",
        "Chargement": "Wird geladen",
        "Chargement des artefacts...": "Artefakte werden geladen …",
        "Chargement:": "Wird geladen:",
        "Chargement...": "Wird geladen …",
        "Chargement…": "Wird geladen …",
        "Checklist": "Checkliste",
        "Chef": "Vorgesetzte/r",
        "chef : {0}": "Leitung: {0}",
        "chef de projet": "Projektleitung",
        "Chef de projet": "Projektleiter",
        "Cheffe de projet": "Projektleiterin",
        "chefs": "Vorgesetzten",
        "chefs au-dessus": "Vorgesetzten darüber",
        "Code postal": "Postleitzahl",
        "Commune": "Gemeinde",
        "Composants actifs": "Aktive Komponenten",
        "Compter uniquement les feuilles (éviter le double-compte parent + enfants)": "Nur Blattaufgaben zählen (Doppelzählung von Eltern + Kindern vermeiden)",
        "Configurer": "Konfigurieren",
        "Configurer les droits (annuaire)": "Rechte konfigurieren (Verzeichnis)",
        "Configurer les droits selon l'annuaire": "Rechte gemäß Verzeichnis konfigurieren",
        "Confirmer": "Bestätigen",
        "Confirmer le déplacement": "Verschieben bestätigen",
        "Connecte": "Angemeldet",
        "Connexion à Grist...": "Verbindung zu Grist …",
        "Consolidé (avec sous-tâches)": "Konsolidiert (mit Unteraufgaben)",
        "Correction bugs": "Fehlerbehebung",
        "Couleur": "Farbe",
        "Couleur des barres": "Farbe der Balken",
        "Couleur des cartes": "Farbe der Karten",
        "Couleur des événements": "Farbe der Termine",
        "Couleur invalide :": "Ungültige Farbe:",
        "Couleur invalide : {0}": "Ungültige Farbe: {0}",
        "Création impossible (droits ?)": "Anlegen nicht möglich (Rechte?)",
        "Créé le": "Erstellt am",
        "Créée": "Angelegt",
        "Créer": "Anlegen",
        "Créer la tâche": "Aufgabe anlegen",
        "Créez la première tâche, puis déplacez-la d'une colonne à l'autre.": "Legen Sie die erste Aufgabe an und ziehen Sie sie dann von Spalte zu Spalte.",
        "Créez une première tâche avec des dates pour la voir apparaître sur la timeline.": "Legen Sie eine erste Aufgabe mit Terminen an, damit sie auf der Zeitachse erscheint.",
        "Critères d'acceptation": "Abnahmekriterien",
        "Critères d'acceptation...": "Abnahmekriterien …",
        "Critique": "Kritisch",
        "Cycle détecté — choix impossible": "Zyklus erkannt — Auswahl nicht möglich",
        "Dans": "In",
        "Dans {0}j": "In {0} T",
        "Dashboard IA": "KI-Dashboard",
        "Data engineer": "Data Engineer",
        "Date": "Datum",
        "daté": "terminiert",
        "Dates": "Termine",
        "Dates mises à jour": "Termine aktualisiert",
        "Dates mises à jour (+{0} tâche{1} liée{2})": "Termine aktualisiert (+{0} verknüpfte Aufgabe(n))",
        "Dates mises à jour (+{0} tâches liées)": "Termine aktualisiert (+{0} verknüpfte Aufgaben)",
        "Début": "Beginn",
        "déc.": "Dez.",
        "Décaler": "Verschieben",
        "Décembre": "Dezember",
        "demi-journees": "Halbtage",
        "demi-journees ({0} h/jour)": "Halbtage ({0} h/Tag)",
        "Demo": "Demo",
        "Démo": "Demo",
        "Démo v1": "Demo v1",
        "Dépendances": "Abhängigkeiten",
        "Dépendances...": "Abhängigkeiten …",
        "Déplier": "Ausklappen",
        "dérivés de l'annuaire": "aus dem Verzeichnis abgeleitet",
        "Dès le": "Ab",
        "Dès le {0}": "Ab {0}",
        "Description": "Beschreibung",
        "Design UI": "UI-Design",
        "Détacher": "Lösen",
        "Détail": "Detail",
        "Détail des 3 périmètres": "Details der 3 Bereiche",
        "Détails": "Details",
        "Dev Backend": "Backend-Entwicklung",
        "Développement frontend": "Frontend-Entwicklung",
        "Developpeur": "Entwickler",
        "Développeur": "Entwickler",
        "Dimanche": "Sonntag",
        "direction": "Direktion",
        "Direction Technique": "Technische Leitung",
        "Directrice": "Direktorin",
        "Dispo": "Verfügbar",
        "Dispo équipe": "Teamverfügbarkeit",
        "Dispo indisponible en groupement «": "„Verfügbar“ ist nicht möglich bei Gruppierung „",
        "Dispo indisponible en groupement « {0} » (marge = notion globale) — vue Prévu rétablie": "„Verfügbar“ ist bei Gruppierung „{0}“ nicht möglich (Reserve = globale Größe) — Ansicht „Geplant“ wiederhergestellt",
        "Disponibilité pendant la période (0 = absent, 50 = mi-temps)": "Verfügbarkeit im Zeitraum (0 = abwesend, 50 = halbtags)",
        "Disponibilites": "Verfügbarkeiten",
        "Document en lecture seule": "Dokument schreibgeschützt",
        "Documentation": "Dokumentation",
        "Donut": "Ring",
        "Droits": "Rechte",
        "Droits ACTIFS :": "AKTIVE Rechte:",
        "Droits poses :": "Gesetzte Rechte:",
        "du {0} au {1}": "vom {0} bis {1}",
        "Échéance": "Fälligkeit",
        "Échéance décalée pour conserver la durée.": "Fälligkeit verschoben, um die Dauer beizubehalten.",
        "Échéances": "Fälligkeiten",
        "Ecriture refusee :": "Schreiben abgelehnt:",
        "Effacer la recherche": "Suche löschen",
        "Effacer les filtres": "Filter zurücksetzen",
        "Effectif": "Personalbestand",
        "Elle cree la table": "Sie legt die Tabelle an",
        "Elle cree les tables": "Sie legt die Tabellen an",
        "elle sera enregistrée telle quelle.": "sie wird unverändert gespeichert.",
        "Email": "E-Mail",
        "emails": "E-Mails",
        "En cours": "In Bearbeitung",
        "en retard": "überfällig",
        "En retard": "Überfällig",
        "En revue": "In Prüfung",
        "en surcharge": "überlastet",
        "Enregistré": "Gespeichert",
        "Enregistrer": "Speichern",
        "Enregistrer les filtres, le tri, la couleur et le niveau actuels sous ce nom": "Aktuelle Filter, Sortierung, Farbe und Ebene unter diesem Namen speichern",
        "Entite": "Einheit",
        "Entites": "Einheiten",
        "equipe": "Team",
        "Équipe": "Team",
        "Equipe Data": "Data-Team",
        "Equipe Web": "Web-Team",
        "Erreur": "Fehler",
        "Erreur :": "Fehler:",
        "Erreur activation :": "Fehler bei der Aktivierung:",
        "Erreur ajout": "Fehler beim Hinzufügen",
        "Erreur ajustement": "Fehler beim Anpassen",
        "Erreur couleur membre": "Fehler bei der Mitgliedsfarbe",
        "Erreur couleur projet": "Fehler bei der Projektfarbe",
        "Erreur création": "Fehler beim Anlegen",
        "Erreur de création": "Fehler beim Anlegen",
        "Erreur de mise à jour": "Fehler beim Aktualisieren",
        "Erreur de rattachement": "Fehler beim Verknüpfen",
        "Erreur de sauvegarde": "Fehler beim Speichern",
        "Erreur de suppression": "Fehler beim Löschen",
        "Erreur déplacement": "Fehler beim Verschieben",
        "Erreur export PNG": "Fehler beim PNG-Export",
        "Erreur mise à jour couleur": "Fehler beim Aktualisieren der Farbe",
        "Erreur sauvegarde": "Fehler beim Speichern",
        "Erreur suppression": "Fehler beim Löschen",
        "estimé": "geschätzt",
        "Estimé": "Geschätzt",
        "Estimer": "Schätzen",
        "Estimer la charge des tâches sans charge à partir de leur estimation ÷ nb assignés": "Aufwand von Aufgaben ohne Aufwand aus Schätzung ÷ Anzahl Zuständige ableiten",
        "et décaler": "und verschieben",
        "et les": "und die",
        "Étaler la charge sur les jours ouvrés (lun-ven) seulement": "Aufwand nur auf Werktage (Mo–Fr) verteilen",
        "Etat indeterminable :": "Status nicht bestimmbar:",
        "Export": "Export",
        "Export CSV généré.": "CSV-Export erstellt.",
        "Export Excel (CSV)": "Excel-Export (CSV)",
        "Export PNG réussi": "PNG-Export erfolgreich",
        "Exporter": "Exportieren",
        "Exporter le plan en CSV (COPIL)": "Plan als CSV exportieren (Lenkungsausschuss)",
        "Fermer": "Schließen",
        "Fermer sans créer": "Schließen ohne Anlegen",
        "Fermer sans créer la tâche ?": "Schließen, ohne die Aufgabe anzulegen?",
        "Feuille de temps": "Stundenzettel",
        "Feuille rejetee": "Stundenzettel abgelehnt",
        "Feuille validee": "Stundenzettel freigegeben",
        "Feuilles": "Stundenzettel",
        "Feuilles de temps": "Stundenzettel",
        "feuilles-de-temps.csv": "stundenzettel.csv",
        "Février": "Februar",
        "Filtre composant": "Komponentenfilter",
        "filtre(s) retiré(s) : élément supprimé": "Filter entfernt: Element gelöscht",
        "Filtres": "Filter",
        "Filtres actifs": "Aktive Filter",
        "Formation équipe": "Teamschulung",
        "Glissez une tâche ici": "Aufgabe hierher ziehen",
        "Granularité": "Granularität",
        "Grouper": "Gruppieren",
        "Grouper par": "Gruppieren nach",
        "h — cliquer pour l'aperçu": "h — klicken für Vorschau",
        "h alloué": "h zugeteilt",
        "h au-dessus de la capacité (": "h über der Kapazität (",
        "h cette": "h in dieser",
        "h disponibles": "h verfügbar",
        "h planifiées": "h geplant",
        "h réalisées": "h geleistet",
        "Haute": "Hoch",
        "Héritée du mode «": "Übernommen aus Modus „",
        "Héritée du mode « {0} »": "Übernommen aus Modus „{0}“",
        "heures": "Stunden",
        "Heures": "Stunden",
        "Hotfix critique": "Kritischer Hotfix",
        "Identifiant BAN": "BAN-Kennung",
        "Il y a {0}j": "Vor {0} T",
        "Image PNG": "PNG-Bild",
        "Impossible de t'identifier dans la table Team.": "Du konntest in der Tabelle Team nicht zugeordnet werden.",
        "Imprimer / PDF": "Drucken / PDF",
        "Inclure terminé": "Erledigte einbeziehen",
        "Indispo": "Abwesend",
        "Indisponibilités (congés, fériés, temps partiel)": "Abwesenheiten (Urlaub, Feiertage, Teilzeit)",
        "Indisponible : le filtre « Niveau » prime sur ce reglage": "Nicht verfügbar: Der Filter „Ebene“ hat Vorrang vor dieser Einstellung",
        "Init. charges": "Aufwand init.",
        "Initialisation de TaskFlow...": "TaskFlow wird initialisiert …",
        "Initialiser la charge": "Aufwand initialisieren",
        "Initialiser la charge des tâches sans charge depuis estimationH ÷ nb assignés": "Aufwand von Aufgaben ohne Aufwand aus estimationH ÷ Anzahl Zuständige initialisieren",
        "j": "T",
        "j d'avance": "T Vorsprung",
        "j de retard": "T Verzug",
        "Jalon": "Meilenstein",
        "Janvier": "Januar",
        "Jeudi": "Donnerstag",
        "jours": "Tage",
        "jours ({0} h/jour)": "Tage ({0} h/Tag)",
        "Jours ouvrés": "Werktage",
        "Juillet": "Juli",
        "Juin": "Juni",
        "Jusqu'au": "Bis",
        "Jusqu'au {0}": "Bis {0}",
        "L'échéance ne peut pas précéder le début : elle est alignée sur le début.": "Die Fälligkeit darf nicht vor dem Beginn liegen: Sie wird auf den Beginn gesetzt.",
        "La date de début ne peut pas dépasser la date de fin": "Das Startdatum darf nicht nach dem Enddatum liegen",
        "La feuille de temps n'est pas encore activee sur ce document.": "Der Stundenzettel ist in diesem Dokument noch nicht aktiviert.",
        "La fin doit être après le début.": "Das Ende muss nach dem Beginn liegen.",
        "La graine «": "Der Ausgangswert „",
        "La graine « {0} » doit être une couleur #RRGGBB.": "Der Ausgangswert „{0}“ muss eine Farbe im Format #RRGGBB sein.",
        "La graine « principal » est obligatoire.": "Der Ausgangswert „principal“ ist erforderlich.",
        "La recherche d'adresse ne répond pas : saisissez l'adresse en entier,": "Die Adresssuche antwortet nicht: Geben Sie die vollständige Adresse ein,",
        "La recherche d'adresse ne répond pas : saisissez l'adresse en entier, elle sera enregistrée telle quelle.": "Die Adresssuche antwortet nicht: Geben Sie die vollständige Adresse ein, sie wird unverändert gespeichert.",
        "La supprimer seule (les sous-tâches deviennent des tâches)": "Nur diese löschen (Unteraufgaben werden zu eigenständigen Aufgaben)",
        "Langue": "Sprache",
        "Latitude": "Breitengrad",
        "Le drag manuel est limité à la même fratrie": "Manuelles Ziehen ist auf Aufgaben derselben Ebene beschränkt",
        "Le mode vaut « clair » ou « sombre ».": "Der Modus ist „clair“ (hell) oder „sombre“ (dunkel).",
        "Le titre est requis": "Der Titel ist erforderlich",
        "Lecture seule — vos droits ne permettent pas la modification": "Schreibgeschützt — Ihre Rechte erlauben keine Änderungen",
        "Lecture seule : modification non autorisee": "Schreibgeschützt: Änderung nicht erlaubt",
        "les dates de": "die Termine um",
        "Les droits du temps ne sont posés que si la Feuille de temps est activée.": "Rechte für Zeiterfassung werden nur gesetzt, wenn der Stundenzettel aktiviert ist.",
        "les siennes": "die eigenen",
        "Les tâches de la liste sont planifiées à d'autres dates.": "Die Aufgaben der Liste sind zu anderen Terminen geplant.",
        "Libellé": "Bezeichnung",
        "Libellé (ex. Congés)": "Bezeichnung (z. B. Urlaub)",
        "liée": "verknüpft",
        "Lier un objet": "Objekt verknüpfen",
        "Lieu": "Ort",
        "Ligne": "Zeile",
        "Limite": "Limit",
        "Liste": "Liste",
        "Livraison": "Auslieferung",
        "Livraison MVP": "MVP-Auslieferung",
        "Longitude": "Längengrad",
        "Lundi": "Montag",
        "Ma semaine": "Meine Woche",
        "Mairie de Marseille, 13001 Marseille": "Rathaus Marseille, 13001 Marseille",
        "Manuel": "Manuell",
        "Maquettes UI/UX": "UI/UX-Entwürfe",
        "Mardi": "Dienstag",
        "Marge cette": "Reserve in dieser",
        "Marquer comme terminée": "Als erledigt markieren",
        "Mars": "März",
        "Membre": "Mitglied",
        "Mercredi": "Mittwoch",
        "Métrique": "Kennzahl",
        "Mi-temps": "Halbtags",
        "Migration DB": "DB-Migration",
        "Mis à jour:": "Aktualisiert:",
        "Mis à jour: {0} · feuilles uniquement": "Aktualisiert: {0} · nur Blattaufgaben",
        "Mis à jour: {0}{1}": "Aktualisiert: {0}{1}",
        "Mobilité": "Mobilität",
        "Mode": "Modus",
        "Mode demo sans donnees.": "Demomodus ohne Daten.",
        "Modèle de données": "Datenmodell",
        "Modification refusee par vos droits": "Änderung durch Ihre Rechte abgelehnt",
        "Modifier": "Bearbeiten",
        "Mois": "Monat",
        "Moyenne": "Mittel",
        "Navigation entre les tâches": "Navigation zwischen Aufgaben",
        "Niveau": "Ebene",
        "Niveau affiché — Tous = arbre ; Actions = tâches sans sous-tâche (feuilles) ; Synthèses = tâches qui regroupent des sous-tâches (parents)": "Angezeigte Ebene — Alle = Baum; Aktionen = Aufgaben ohne Unteraufgaben (Blätter); Sammelaufgaben = Aufgaben, die Unteraufgaben bündeln (Eltern)",
        "Nom": "Name",
        "Nom de la vue": "Name der Ansicht",
        "Nom du jalon...": "Name des Meilensteins …",
        "Non": "Nein",
        "non trouvé": "nicht gefunden",
        "Nouvelle entite": "Neue Einheit",
        "Nouvelle personne": "Neue Person",
        "Nouvelle tâche": "Neue Aufgabe",
        "Novembre": "November",
        "Objets liés": "Verknüpfte Objekte",
        "Octobre": "Oktober",
        "Options d'affichage": "Darstellungsoptionen",
        "Ordre du jour": "Tagesordnung",
        "Organigramme": "Organigramm",
        "organisation": "Organisation",
        "Oui": "Ja",
        "Ouvrez d'abord le Kanban ou le Gantt sur ce document : ils créent les tables TaskFlow. Le Dashboard s'alimentera ensuite tout seul.": "Öffnen Sie zuerst das Kanban oder das Gantt in diesem Dokument: Sie legen die TaskFlow-Tabellen an. Das Dashboard füllt sich danach von selbst.",
        "Ouvrir la tâche parent": "Übergeordnete Aufgabe öffnen",
        "Par priorité": "Nach Priorität",
        "Par statut": "Nach Status",
        "Parent": "Übergeordnet",
        "Parent :": "Übergeordnet:",
        "Participants": "Teilnehmende",
        "Passé": "Erfasst",
        "Perf frontend": "Frontend-Performance",
        "période": "Zeitraum",
        "Période": "Zeitraum",
        "Periode courante": "Aktueller Zeitraum",
        "Période précédente": "Vorheriger Zeitraum",
        "Période suivante": "Nächster Zeitraum",
        "Périodes": "Zeiträume",
        "Personne": "Person",
        "Personnes": "Personen",
        "pic {0}": "Spitze {0}",
        "Pilotage / coordination": "Steuerung / Koordination",
        "Plan - TaskFlow": "Plan - TaskFlow",
        "Plan de charge": "Auslastungsplan",
        "plan-de-charge-{0}.csv": "auslastungsplan-{0}.csv",
        "planifiée": "eingeplant",
        "Pluri": "Mehrj.",
        "Pluriannuel": "Mehrjährig",
        "Plus d'actions": "Weitere Aktionen",
        "Points à traiter": "Zu besprechende Punkte",
        "Portail & services": "Portal & Dienste",
        "Porte d'interface en échec : thème refusé (": "Kontrastprüfung fehlgeschlagen: Design abgelehnt (",
        "Porte d'interface en échec : thème refusé ({0}, {1}, {2} pour un seuil de {3})": "Kontrastprüfung fehlgeschlagen: Design abgelehnt ({0}, {1}, {2} bei einem Schwellenwert von {3})",
        "porte(s) en échec après correction :": "Prüfung(en) nach Korrektur fehlgeschlagen:",
        "porte(s) en échec après correction : {0}": "Prüfung(en) nach Korrektur fehlgeschlagen: {0}",
        "Portefeuille": "Portfolio",
        "Portefeuilles": "Portfolios",
        "Portefeuilles activés. Affectez les projets dans la table « Projects » (colonne Portefeuille).": "Portfolios aktiviert. Ordnen Sie die Projekte in der Tabelle „Projects“ zu (Spalte Portefeuille).",
        "Pour proposer des adresses, les caractères saisis sont envoyés à la Géoplateforme,": "Für Adressvorschläge werden die eingegebenen Zeichen an die Géoplateforme gesendet,",
        "Pour proposer des adresses, les caractères saisis sont envoyés à la Géoplateforme, service de l'État.": "Für Adressvorschläge werden die eingegebenen Zeichen an die Géoplateforme, einen Dienst des französischen Staates, gesendet.",
        "pour un seuil de": "bei einem Schwellenwert von",
        "Préparation export...": "Export wird vorbereitet …",
        "Prérequis": "Voraussetzungen",
        "Prerequis :": "Voraussetzungen:",
        "Preset": "Vorauswahl",
        "Prévu": "Geplant",
        "priorité": "Priorität",
        "Priorité": "Priorität",
        "Priorités": "Prioritäten",
        "Progression": "Fortschritt",
        "Projet": "Projekt",
        "Projet / imputation": "Projekt / Kontierung",
        "Projet/Imputation": "Projekt/Kontierung",
        "Projets": "Projekte",
        "proprietaire": "Dokumenteigentümer",
        "Proto mobile v1": "Mobiler Prototyp v1",
        "Rattachements": "Verknüpfungen",
        "Rattacher cette tâche à une ligne d'une autre table nécessite la table « Rattachements », créée automatiquement (sans impact sur l'existant). La créer maintenant ?": "Um diese Aufgabe mit einer Zeile einer anderen Tabelle zu verknüpfen, wird die Tabelle „Rattachements“ benötigt (wird automatisch angelegt, ohne Auswirkung auf Bestehendes). Jetzt anlegen?",
        "Réaffecter «": "Neu zuweisen: „",
        "Réaffecter « {0} » de {1} à {2}": "„{0}“ von {1} an {2} neu zuweisen",
        "Réaffecter à un membre (sa marge est indiquée)": "Einem Mitglied neu zuweisen (Reserve wird angezeigt)",
        "Realise": "Ist",
        "réalisé": "geleistet",
        "Réalisé": "Ist",
        "réalisé = temps passé saisi ·": "Ist = erfasste Zeit ·",
        "réalisée": "geleistet",
        "Recherche en cours…": "Suche läuft …",
        "Rechercher": "Suchen",
        "Rechercher...": "Suchen …",
        "Refonte Portail": "Portal-Relaunch",
        "Refuse :": "Abgelehnt:",
        "Regrouper la charge par portefeuille nécessite la table « Portefeuilles » et la colonne « Projects.portefeuille ». Les créer maintenant ? (rétro-compatible, sans impact sur l'existant)": "Die Gruppierung des Aufwands nach Portfolio benötigt die Tabelle „Portefeuilles“ und die Spalte „Projects.portefeuille“. Jetzt anlegen? (abwärtskompatibel, ohne Auswirkung auf Bestehendes)",
        "Réinitialiser": "Zurücksetzen",
        "REJETEE - a corriger et resoumettre": "ABGELEHNT – korrigieren und erneut einreichen",
        "Rejeter": "Ablehnen",
        "Renseigne les deux dates.": "Gib beide Daten an.",
        "Renseignez la charge par personne + des dates sur les tâches.": "Erfassen Sie den Aufwand pro Person und Termine an den Aufgaben.",
        "Renseignez un début et une échéance pour les voir sur la timeline.": "Geben Sie Beginn und Fälligkeit an, damit sie auf der Zeitachse erscheinen.",
        "Replier": "Einklappen",
        "Réponse": "Antwort",
        "Réponse {0}": "Antwort {0}",
        "Réseau indisponible.": "Netzwerk nicht verfügbar.",
        "Reserve au proprietaire du document.": "Nur für Dokumenteigentümer.",
        "Résorber : réduire les heures, replanifier les dates, ou réaffecter (⇄).": "Abbauen: Stunden reduzieren, Termine verschieben oder neu zuweisen (⇄).",
        "Responsable": "Verantwortlich",
        "Responsable exploitation": "Betriebsleiter/in",
        "Ressource": "Ressource",
        "Reste": "Rest",
        "Retirer": "Entfernen",
        "Retirer les droits": "Rechte entfernen",
        "Retour": "Zurück",
        "Retrait...": "Wird entfernt …",
        "Réunion": "Besprechung",
        "Réunion client": "Kundentermin",
        "Réversible": "Umkehrbar",
        "Revue de code": "Code-Review",
        "Role": "Rolle",
        "Rôle": "Rolle",
        "Routes API": "API-Routen",
        "Saisi via la Feuille de temps": "Über den Stundenzettel erfasst",
        "Saisie du realise par jour - export Excel": "Tägliche Zeiterfassung – Excel-Export",
        "Saisie du realise avec heure de debut et de fin - export Excel": "Zeiterfassung mit Von- und Bis-Zeit – Excel-Export",
        "Saisies": "Einträge",
        "+ Nouveau projet": "+ Neues Projekt",
        "Nouveau projet": "Neues Projekt",
        "Supprimer dans Grist": "Löschen in Grist",
        "La suppression se fait dans Grist (table Projects), car des taches et des LV sont rattaches au projet.": "Löschen geht in Grist (Tabelle Projects), weil Aufgaben und LVs am Projekt hängen.",
        "en cours": "laufend",
        "termines": "abgeschlossen",
        "termine": "abgeschlossen",
        "Aucun projet en cours.": "Kein laufendes Projekt.",
        "Aucun projet termine.": "Kein abgeschlossenes Projekt.",
        "Choisir un projet a gauche, ou en creer un.": "Links ein Projekt wählen oder ein neues anlegen.",
        "Numero de projet": "Projektnummer",
        "Nom du projet": "Projektname",
        "Maitre d'ouvrage": "Bauherr",
        "Rue": "Straße",
        "Ville": "Ort",
        "Debut": "Beginn",
        "Fin": "Ende",
        "{0} ouvertes · {1} taches": "{0} offen · {1} Aufgaben",
        "Les modifications sont ecrites tout de suite dans la table « Projects ». TaskFlow et l'AVA lisent la meme table.": "Änderungen werden sofort in die Tabelle „Projects“ geschrieben. TaskFlow und die AVA lesen dieselbe Tabelle.",
        "La table Projects n'existe pas encore. Ouvrir d'abord le Kanban ou le Gantt pour installer TaskFlow.": "Die Tabelle Projects gibt es noch nicht. Zuerst Kanban oder Gantt öffnen, um TaskFlow einzurichten.",
        "Violet": "Violett", "Vert": "Grün", "Petrole": "Petrol", "Ocre": "Ocker", "Bleu": "Blau", "Carmin": "Karmin", "Terre": "Umbra",
        "+ Saisie": "+ Eintrag",
        "De": "von",
        "A": "bis",
        "Duree": "Dauer",
        "Note": "Notiz",
        "optionnel": "optional",
        "Week-end": "Wochenende",
        "Heure a verifier": "Zeit prüfen",
        "Passe minuit": "Geht über Mitternacht",
        "Chevauche une autre saisie": "Überschneidet sich mit einem anderen Eintrag",
        "Supprimer la saisie": "Eintrag löschen",
        "Cliquer dans la frise cree une saisie a cette heure": "Ein Klick in die Zeitleiste legt einen Eintrag zu dieser Uhrzeit an",
        "Aucune tache disponible": "Keine Aufgabe verfügbar",
        "Vue de lecture : somme des saisies par tache et par jour. Pour saisir ou corriger, passer sur « Saisies ».": "Nur zum Ansehen: Summe der Einträge je Aufgabe und Tag. Eingeben und ändern geht unter „Einträge“.",
        "Une saisie = un jour, une tache, de… a… (ex. 10:00-11:30). Saisie rapide : 10 → 10:00, 915 → 09:15. « + Saisie » commence la ou la derniere saisie du jour s'arrete. Fin avant debut = passage de minuit. La somme par tache alimente « temps passe ».": "Ein Eintrag ist ein Tag, eine Aufgabe, von … bis … (z. B. 10:00–11:30). Kurz tippen: 10 → 10:00, 915 → 09:15. „+ Eintrag“ beginnt dort, wo der letzte Eintrag des Tages endet. Liegt „bis“ vor „von“, geht der Eintrag über Mitternacht. Die Summe je Aufgabe landet in „Ist-Stunden“.",
        "Saisie du realise par jour - validation par le chef (annuaire) - export Excel": "Tägliche Zeiterfassung – Freigabe durch Vorgesetzte (Verzeichnis) – Excel-Export",
        "Saisies de temps": "Zeiterfassungen",
        "Saisissez au moins": "Geben Sie mindestens",
        "Saisissez au moins {0} caractères pour chercher.": "Geben Sie mindestens {0} Zeichen ein, um zu suchen.",
        "Samedi": "Samstag",
        "Sans dates": "Ohne Termine",
        "sans dates — non planifiée": "ohne Termine — nicht eingeplant",
        "Sans portefeuille": "Ohne Portfolio",
        "Sans projet": "Ohne Projekt",
        "Sans titre": "Ohne Titel",
        "Schema initialisé (": "Schema initialisiert (",
        "Schema initialisé ({0} tables, {1} colonnes)": "Schema initialisiert ({0} Tabellen, {1} Spalten)",
        "Schema OK": "Schema OK",
        "Schéma:": "Schema:",
        "Schéma: {0}": "Schema: {0}",
        "Sem": "Wo",
        "Sem.": "Wo.",
        "semaine": "Woche",
        "Semaine": "Woche",
        "Semaine {0}": "Woche {0}",
        "Semaine du": "Woche vom",
        "Semaine du {0} au {1}": "Woche vom {0} bis {1}",
        "Semaine soumise pour validation": "Woche zur Freigabe eingereicht",
        "Semaine validee": "Woche freigegeben",
        "Semaines": "Wochen",
        "Semestre": "Halbjahr",
        "Septembre": "September",
        "service": "Abteilung",
        "service de l'État.": "einen Dienst des französischen Staates.",
        "Service Etudes": "Abteilung Planung",
        "Service Exploitation": "Abteilung Betrieb",
        "soumet, son ou ses": "reichen ein, ihre",
        "Soumettre la semaine": "Woche einreichen",
        "Soumettre la semaine{0}": "Woche einreichen{0}",
        "SOUMISE - en attente de validation": "EINGEREICHT – wartet auf Freigabe",
        "Soumission retiree": "Einreichung zurückgezogen",
        "Source inconnue :": "Unbekannte Quelle:",
        "sous-tâches": "Unteraufgaben",
        "Sous-tâches": "Unteraufgaben",
        "Sous-tâches (checklist)": "Unteraufgaben (Checkliste)",
        "Sous-tâches (hiérarchie)": "Unteraufgaben (Hierarchie)",
        "Sous-tâches structurelles": "Strukturelle Unteraufgaben",
        "Specs à cadrer": "Spezifikationen festlegen",
        "Statut": "Status",
        "Statut feuille": "Status Stundenzettel",
        "Statuts": "Status",
        "Sujet de la réunion...": "Thema der Besprechung …",
        "Suppr.": "Löschen",
        "Supprimée": "Gelöscht",
        "Supprimée (sous-tâches conservées)": "Gelöscht (Unteraufgaben beibehalten)",
        "Supprimer": "Löschen",
        "Supprimer cette tâche ?": "Diese Aufgabe löschen?",
        "Supprimer cette vue": "Diese Ansicht löschen",
        "sur cette période.": "in diesem Zeitraum.",
        "surcharge": "Überlastung",
        "surcharge (> 100%)": "Überlastung (> 100 %)",
        "Synthèses": "Sammelaufgaben",
        "Table": "Tabelle",
        "Table Tasks absente.": "Tabelle Tasks fehlt.",
        "Tableau": "Tabelle",
        "Tache": "Aufgabe",
        "tâche": "Aufgabe",
        "Tâche": "Aufgabe",
        "Tâche créée": "Aufgabe angelegt",
        "Tâche parente ajustée à ses sous-tâches": "Übergeordnete Aufgabe an ihre Unteraufgaben angepasst",
        "Tâche précédente": "Vorherige Aufgabe",
        "Tâche suivante": "Nächste Aufgabe",
        "tâche(s) initialisée(s).": "Aufgabe(n) initialisiert.",
        "tâche(s) sans charge mais avec estimation + assignés. Répartir l'estimation ÷ nb assignés ?": "Aufgabe(n) ohne Aufwand, aber mit Schätzung und Zuständigen. Schätzung ÷ Anzahl Zuständige verteilen?",
        "Taches": "Aufgaben",
        "tâches": "Aufgaben",
        "Tâches": "Aufgaben",
        "tâches actives": "aktive Aufgaben",
        "tâches au total": "Aufgaben insgesamt",
        "tâches supprimées": "Aufgaben gelöscht",
        "tâches terminées": "erledigte Aufgaben",
        "tâches terminées exclues": "erledigte Aufgaben ausgeschlossen",
        "Tapez une adresse...": "Adresse eingeben …",
        "TaskFlow - Feuille de temps": "TaskFlow - Stundenzettel",
        "TaskFlow - Organigramme": "TaskFlow - Organigramm",
        "Taux": "Anteil",
        "Taux de complétion %": "Erledigungsquote %",
        "Team = logins Grist. Reserve au": "Team = Grist-Anmeldungen. Nur für",
        "Temps & charge": "Zeit & Aufwand",
        "tension": "angespannt",
        "tension (85-100%)": "angespannt (85–100 %)",
        "Terminé": "Erledigt",
        "Terminées": "Erledigt",
        "Terminées (tout)": "Erledigt (alle)",
        "Terminées ce sem.": "Erledigt diese Wo.",
        "terminées cette semaine": "diese Woche erledigt",
        "Terminer": "Fertig",
        "Tests QA": "QA-Tests",
        "Tests unitaires": "Unit-Tests",
        "Tests unitaires API": "API-Unit-Tests",
        "Timeline": "Zeitachse",
        "Timeline par": "Zeitachse nach",
        "Timeline par {0}": "Zeitachse nach {0}",
        "Timeline par personne": "Zeitachse pro Person",
        "Timeline par personne : les tâches de chacun en barres sur la fenêtre": "Zeitachse pro Person: die Aufgaben jeder Person als Balken im Zeitfenster",
        "Titre": "Titel",
        "Titre de la tâche...": "Titel der Aufgabe …",
        "Titre requis": "Titel erforderlich",
        "Total": "Gesamt",
        "Total :": "Summe:",
        "Total {0}": "Summe {0}",
        "Total consolidé :": "Konsolidierte Summe:",
        "Total heures": "Summe Stunden",
        "Total tâches": "Aufgaben gesamt",
        "Tous": "Alle",
        "Tout": "Alle",
        "Tout effacer": "Alles löschen",
        "Toutes": "Alle",
        "Tri": "Sortierung",
        "Trim": "Quart.",
        "Trim.": "Quart.",
        "Trimestre": "Quartal",
        "Trop de recherches d'affilée : patientez une seconde, puis recommencez.": "Zu viele Suchen hintereinander: Warten Sie eine Sekunde und versuchen Sie es erneut.",
        "Trop de requêtes.": "Zu viele Anfragen.",
        "Type": "Typ",
        "Type inconnu": "Unbekannter Typ",
        "Unité": "Einheit",
        "Unite :": "Einheit:",
        "Unite : {0}": "Einheit: {0}",
        "Validation design": "Design-Abnahme",
        "VALIDEE": "FREIGEGEBEN",
        "valident.": "geben frei.",
        "Valider": "Freigeben",
        "Vélocité": "Velocity",
        "Vendredi": "Freitag",
        "Vérification de la table Artefacts...": "Tabelle Artefacts wird geprüft …",
        "Verification...": "Wird geprüft …",
        "Verifie que ta ligne Team a le bon email / gristUserId.": "Prüfe, ob deine Team-Zeile die richtige E-Mail / gristUserId hat.",
        "Voir les tâches": "Aufgaben anzeigen",
        "Voir toutes les tâches de la période": "Alle Aufgaben des Zeitraums anzeigen",
        "vs capacite": "vs. Kapazität",
        "Vue": "Ansicht",
        "Vue Dispo : groupement « Personne » (la marge ne se mesure qu'au global, tous projets confondus)": "Ansicht „Verfügbar“: Gruppierung „Person“ (die Reserve wird nur global über alle Projekte gemessen)",
        "Vue enregistrée": "Gespeicherte Ansicht",
        "Vue pluriannuelle, graduée au trimestre": "Mehrjahresansicht, in Quartalen",
        "Widget relié à la table Tasks (Ctrl+Z dans Grist pour annuler)": "Widget mit der Tabelle Tasks verbunden (Strg+Z in Grist zum Rückgängigmachen)",
        "Σ fenêtre": "Σ Zeitraum",
        // __DICT_DE_END__
    } };

    if (lang !== 'fr') { try { start(); } catch (e) { /* jamais bloquant */ } }

    return {
        t: t, fmt: fmt, lang: getLang, setLang: setLang, langs: LANGS, langField: langField,
        locale: locale, months: months, days: days,
        translateTree: translateTree, start: start,
        _dict: DICT, _setLangForTests: function (l) { lang = l; exact = null; cache.clear(); }
    };
})();
