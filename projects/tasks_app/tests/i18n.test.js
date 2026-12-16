'use strict';
// Tests de la traduction de l'interface (core/taskflow-i18n.js) : allemand par defaut,
// francais reactivable, motifs a variables, et detection des statuts allemands par le core.
const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const i18nSrc = fs.readFileSync(path.join(__dirname, '..', 'core', 'taskflow-i18n.js'), 'utf8');
const coreSrc = fs.readFileSync(path.join(__dirname, '..', 'core', 'taskflow-core.js'), 'utf8');
const load = () => new Function(i18nSrc + '\nreturn TF_I18N;')();

describe('TF_I18N — traduction', () => {
    it('allemand par defaut hors navigateur', () => {
        const I = load();
        assert.equal(I.lang(), 'de');
        assert.equal(I.locale(), 'de-DE');
    });
    it('textes exacts, espaces et apostrophes normalises', () => {
        const I = load();
        assert.equal(I.t('Supprimer cette tâche ?'), 'Diese Aufgabe löschen?');
        assert.equal(I.t('  Fermer '), '  Schließen ');
        assert.equal(I.t('Aujourd’hui'), 'Heute');
        assert.equal(I.t('Options d\'affichage'), 'Darstellungsoptionen');
    });
    it('affixes non alphabetiques conserves', () => {
        const I = load();
        assert.equal(I.t('Tâches (3)'), 'Aufgaben (3)');
        assert.equal(I.t('+ Nouvelle tâche'), '+ Neue Aufgabe');
        assert.equal(I.t('Rechercher...'), 'Suchen …');
    });
    it('motifs a variables, captures traduites', () => {
        const I = load();
        assert.equal(I.t('Réaffecter « Analyse » de Alice à Bob'), '„Analyse“ von Alice an Bob neu zuweisen');
        assert.equal(I.t('Semaine du 14 déc. au 20 déc.'), 'Woche vom 14 déc. bis 20 déc.');
        assert.equal(I.t('Unite : jours (7 h/jour)'), 'Einheit: Tage (7 h/Tag)');
    });
    it('texte inconnu ou sans lettre : inchange', () => {
        const I = load();
        assert.equal(I.t('Mon projet perso 2026'), 'Mon projet perso 2026');
        assert.equal(I.t('12 / 35'), '12 / 35');
        assert.equal(I.t(null), null);
    });
    it('francais : aucune traduction', () => {
        const I = load();
        I._setLangForTests('fr');
        assert.equal(I.t('Fermer'), 'Fermer');
        assert.deepEqual(I.months('short').slice(0, 2), ['janv.', 'févr.']);
        assert.equal(I.locale(), 'fr-FR');
    });
    it('mois et jours allemands (index 0 = dimanche)', () => {
        const I = load();
        assert.equal(I.months('long')[2], 'März');
        assert.equal(I.months('abbr').length, 12);
        assert.equal(I.days('short')[1], 'Mo');
        assert.equal(I.days('long')[0], 'Sonntag');
    });
    it('dictionnaire : aucune valeur vide, aucun motif avec variable inconnue', () => {
        const I = load();
        for (const [k, v] of Object.entries(I._dict.de)) {
            assert.ok(v && v.trim(), 'valeur vide pour ' + k);
            const ks = new Set((k.match(/\{\d+\}/g) || []));
            for (const p of (v.match(/\{\d+\}/g) || [])) assert.ok(ks.has(p), k + ' -> ' + v);
        }
    });
    it('champ de langue pour le menu Affichage', () => {
        const f = load().langField();
        assert.equal(f.label, 'Langue');
        assert.match(f.html, /value="de" selected/);
        assert.match(f.html, /TF_I18N\.setLang/);
    });
});

describe('Core avec TF_I18N', () => {
    const TF = new Function(i18nSrc + '\n' + coreSrc + '\nreturn TF;')();
    it('TF.i18n expose le module, mois courts allemands', () => {
        assert.ok(TF.i18n);
        assert.equal(TF.monthShort(new Date(2026, 2, 5)), 'März');
    });
    it('statuts allemands reconnus (fait / annule)', () => {
        const cfg = TF.buildStatusConfig([
            { value: 'Offen', label: 'Offen' }, { value: 'In Bearbeitung', label: 'In Bearbeitung' },
            { value: 'Erledigt', label: 'Erledigt' }, { value: 'Abgebrochen', label: 'Abgebrochen' }
        ]);
        assert.equal(cfg.doneValue, 'Erledigt');
        assert.ok(TF.isDead(cfg, 'Abgebrochen'));
        assert.ok(TF.isLive(cfg, 'In Bearbeitung'));
    });
    it('sans TF_I18N (Whiteboard), le core reste en francais', () => {
        const TF0 = new Function(coreSrc + '\nreturn TF;')();
        assert.equal(TF0.i18n, null);
        assert.equal(TF0.monthShort(new Date(2026, 0, 5)), 'Janv.');
    });
});
