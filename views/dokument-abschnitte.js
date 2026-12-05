// ── Klausurstil: Eingabe in Reitern (Kopf · Aufgabe 1 · …) ────────
// DV.quelle bleibt der einzige Dokumenttext (Speichern, Cloud, Bilder,
// Vorschau arbeiten unverändert damit). Die Reiter zeigen im Textfeld nur
// jeweils einen Ausschnitt: Abschnitt 0 ist alles vor der ersten
// "## Aufgabe", jeder weitere beginnt mit seiner Aufgabenüberschrift.
// Zusammengesetzt ergeben die Abschnitte wieder den ganzen Text.

var DV_KOPF_FELDER = [
  ['titel',     'Titel (Fußzeile, Speichername)'],
  ['kurs',      'Kurs'],
  ['lehrer',    'Kürzel'],
  ['thema',     'Thema'],
  ['stufe',     'Stufe'],
  ['schuljahr', 'Schuljahr'],
  ['datum',     'Datum (TT.MM.JJJJ)'],
  ['zeit',      'Zeit in Minuten']
];
var DV_UEBERSCHRIFT = /^\s*##(\s|$)/;

// ── Reine Textfunktionen ─────────────────────────────────────────
function dvTeilen(quelle) {
  var zeilen = String(quelle || '').split('\n');
  var teile = [], start = 0;
  zeilen.forEach(function (z, i) {
    if (DV_UEBERSCHRIFT.test(z)) { teile.push(zeilen.slice(start, i).join('\n')); start = i; }
  });
  teile.push(zeilen.slice(start).join('\n'));
  // Ohne jede Aufgabe ist der ganze Text der Kopfabschnitt.
  return teile;
}

function dvZusammen(teile) {
  return (teile[0] === '' ? teile.slice(1) : teile).join('\n');
}

// Zeichenposition, an der Abschnitt i im ganzen Text beginnt.
function dvAbschnittOffset(teile, i) {
  var pos = 0;
  for (var j = 0; j < i; j++) if (!(j === 0 && teile[0] === '')) pos += teile[j].length + 1;
  return pos;
}

// Bereich der Kopfdaten (--- … ---) am Anfang: Index der schließenden Zeile, sonst -1.
function dvKopfEnde(zeilen) {
  if ((zeilen[0] || '').trim() !== '---') return -1;
  for (var i = 1; i < zeilen.length; i++) if (zeilen[i].trim() === '---') return i;
  return -1;
}

function dvKopfLesen(text) {
  var zeilen = String(text || '').split('\n'), ende = dvKopfEnde(zeilen), werte = {};
  for (var i = 1; i < ende; i++) {
    var m = zeilen[i].match(/^\s*([\wäöüÄÖÜß.-]+)\s*:\s*(.*)$/);
    if (m) werte[m[1].toLowerCase()] = m[2].trim();
  }
  return werte;
}

// Einen Kopfwert setzen; unbekannte Zeilen und Text dahinter bleiben stehen.
function dvKopfSetzen(text, schluessel, wert) {
  var zeilen = String(text || '').split('\n'), ende = dvKopfEnde(zeilen);
  if (ende < 0) {
    zeilen = ['---', '---', ''].concat(String(text || '').trim() ? zeilen : []);
    ende = 1;
  }
  var neu = schluessel + ': ' + String(wert).replace(/\n/g, ' ');
  for (var i = 1; i < ende; i++) {
    var m = zeilen[i].match(/^\s*([\wäöüÄÖÜß.-]+)\s*:/);
    if (m && m[1].toLowerCase() === schluessel) { zeilen[i] = neu; return zeilen.join('\n'); }
  }
  zeilen.splice(ende, 0, neu);
  return zeilen.join('\n');
}

// Text im Kopfabschnitt, der nicht zu den Kopfdaten gehört.
function dvKopfRest(text) {
  var zeilen = String(text || '').split('\n');
  return zeilen.slice(dvKopfEnde(zeilen) + 1).join('\n').trim();
}
function dvKopfRestSetzen(text, rest) {
  var zeilen = String(text || '').split('\n'), ende = dvKopfEnde(zeilen);
  var kopf = ende < 0 ? '' : zeilen.slice(0, ende + 1).join('\n') + '\n\n';
  return kopf + (rest ? rest + '\n' : '');
}

// Kopfdaten mitten in einem eingefügten Text (ganze Klausur in ein
// Aufgabenfeld kopiert): herauslösen. null, wenn keine dabei sind.
function dvKopfHerausloesen(text) {
  var m = String(text).match(/(^|\n)---[ \t]*\n((?:[ \t]*[\wäöüÄÖÜß.-]+[ \t]*:.*\n|[ \t]*\n)+)---[ \t]*(?=\n|$)/);
  if (!m || !/^[ \t]*(titel|kurs|lehrer|thema|stufe|schuljahr|datum|zeit)[ \t]*:/im.test(m[2])) return null;
  return {
    werte: dvKopfLesen('---\n' + m[2] + '---'),
    rest: (text.slice(0, m.index) + text.slice(m.index + m[0].length)).replace(/^\n+/, '')
  };
}

// Steht im Dokument noch JJJJ-MM-TT (aus Dateien oder dem Chat), zeigt das
// Formular TT.MM.JJJJ. Auf dem Blatt erscheinen beide Schreibweisen gleich.
function dvDatumEuropaeisch(wert) {
  return String(wert).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$3.$2.$1');
}

// ── Zustand ──────────────────────────────────────────────────────
function dvReiterAktivSoll() {
  var v = dvVorlage(DV.vorlageId);
  return !!(v && v.aufgabe && v.aufgabe.stil === 'klausur');
}

// Wird am Anfang jedes dvUpdate() aufgerufen: neu aufteilen, wenn sich der
// Text von außen geändert hat oder die Vorlage den Stil wechselt.
function dvEditorAbgleichen() {
  var soll = dvReiterAktivSoll();
  if (soll) {
    if (!DV.reiterModus || DV.quelle !== DV.teileStand) {
      DV.reiterModus = true;
      dvNeuAufteilen();
      dvEditorZeigen();
    } else dvReiterLeisteZeichnen();
  } else if (DV.reiterModus) {
    DV.reiterModus = false;
    dvEditorZeigen();
  }
}

function dvNeuAufteilen() {
  DV.teile = dvTeilen(DV.quelle);
  DV.teileStand = DV.quelle;
  DV.abschnitt = Math.max(0, Math.min(DV.abschnitt || 0, DV.teile.length - 1));
}

// Nach Änderungen an DV.teile: ganzen Text daraus bauen.
function dvTeileUebernehmen() {
  DV.quelle = dvZusammen(DV.teile);
  DV.teileStand = DV.quelle;
}

// Inhalt des Textfelds in den Dokumenttext übernehmen.
function dvFeldUebernehmen(text) {
  if (!DV.reiterModus) { DV.quelle = text; return; }
  DV.teile[DV.abschnitt] = text;
  dvTeileUebernehmen();
}

// Wird das Textfeld neu gefüllt, rollt der Browser ans Ende. Diese Funktion
// merkt sich Ausschnitt (und Cursor) und liefert eine, die beides wiederherstellt.
function dvAnsichtMerken() {
  var ta = document.getElementById('dv-ta');
  if (!ta) return function () {};
  var oben = ta.scrollTop, von = ta.selectionStart, bis = ta.selectionEnd, abschnitt = DV.abschnitt;
  return function (mitCursor) {
    if (DV.abschnitt !== abschnitt) return;
    if (mitCursor) ta.setSelectionRange(von, bis);
    ta.scrollTop = oben;
    // Safari rollt nach dem Fokussieren erst verzögert zum Cursor.
    requestAnimationFrame(function () { ta.scrollTop = oben; });
  };
}

// DV.quelle wurde als Ganzes geändert (Laden, Bilder-Panel …): Textfeld neu füllen.
function dvFeldNeu() {
  if (DV.reiterModus) dvNeuAufteilen();
  dvEditorZeigen();
}

// Zeilennummer im ganzen Text, vor der der sichtbare Abschnitt beginnt.
function dvZeilenOffset() {
  if (!DV.reiterModus) return 0;
  return DV.quelle.slice(0, dvAbschnittOffset(DV.teile, DV.abschnitt)).split('\n').length - 1;
}

// Cursor an eine Position im ganzen Text setzen (ggf. Reiter wechseln).
function dvCursorSetzen(pos) {
  var ta = document.getElementById('dv-ta');
  if (!ta) return;
  if (DV.reiterModus) {
    var i = DV.teile.length - 1;
    while (i > 0 && dvAbschnittOffset(DV.teile, i) > pos) i--;
    if (i !== DV.abschnitt) { DV.abschnitt = i; dvEditorZeigen(); }
    pos -= dvAbschnittOffset(DV.teile, i);
  }
  ta.focus();
  ta.setSelectionRange(pos, pos);
}

// ── Oberfläche ───────────────────────────────────────────────────
function dvEditorZeigen() {
  var ta = document.getElementById('dv-ta');
  var pane = document.getElementById('dv-inhalt-pane');
  if (!ta || !pane) return;
  var kopf = !!DV.reiterModus && DV.abschnitt === 0;
  pane.classList.toggle('dv-reiter-modus', !!DV.reiterModus);
  pane.classList.toggle('dv-kopf-offen', kopf);
  ta.value = DV.reiterModus ? DV.teile[DV.abschnitt] : DV.quelle;
  ta.scrollTop = 0;
  dvReiterLeisteZeichnen();
  dvKopfFormularZeichnen(kopf);
  dvHighlightAktualisieren();
  dvBilderPanelAktualisieren();
}

function dvAbschnittWaehlen(i) {
  DV.abschnitt = i;
  dvEditorZeigen();
}

function dvReiterLeisteZeichnen() {
  var leiste = document.getElementById('dv-reiter');
  if (!leiste) return;
  leiste.innerHTML = '';
  if (!DV.reiterModus) return;
  DV.teile.forEach(function (teil, i) {
    var titel = teil.split('\n')[0].replace(DV_UEBERSCHRIFT, '').trim();
    var b = btn(i === 0 ? 'Kopf' : 'Aufgabe ' + i, 'dv-reiter-knopf' + (i === DV.abschnitt ? ' aktiv' : ''));
    if (i > 0) b.title = titel;
    b.onclick = function () { dvAbschnittWaehlen(i); };
    leiste.appendChild(b);
  });
  var plus = btn('+', 'dv-reiter-knopf');
  plus.title = 'Neue Aufgabe anhängen';
  plus.onclick = dvAufgabeNeu;
  leiste.appendChild(plus);

  var i = DV.abschnitt;
  if (i > 0) {
    var rechts = mk('span', 'dv-reiter-aktionen');
    [['◀', 'Aufgabe nach vorn', i > 1, function () { dvAufgabeVerschieben(-1); }],
     ['▶', 'Aufgabe nach hinten', i < DV.teile.length - 1, function () { dvAufgabeVerschieben(1); }],
     ['🗑', 'Diese Aufgabe löschen', true, dvAufgabeLoeschen]].forEach(function (a) {
      var b = btn(a[0], 'btn btn-ghost btn-xs');
      b.title = a[1];
      b.disabled = !a[2];
      b.onclick = a[3];
      rechts.appendChild(b);
    });
    leiste.appendChild(rechts);
    if (!DV_UEBERSCHRIFT.test(DV.teile[i].split('\n')[0])) {
      leiste.appendChild(tx('div', 'dv-reiter-warnung', 'Die erste Zeile muss mit „## Aufgabe“ beginnen.'));
    }
  }
}

function dvKopfFormularZeichnen(sichtbar) {
  var form = document.getElementById('dv-kopf-form');
  if (!form) return;
  form.innerHTML = '';
  if (!sichtbar) return;
  var werte = dvKopfLesen(DV.teile[0]);

  function uebernehmen(neuerKopf) {
    DV.teile[0] = neuerKopf;
    dvTeileUebernehmen();
    dvUpdateSpaeter();
  }
  DV_KOPF_FELDER.forEach(function (f) {
    var zeile = mk('label', 'dv-kopf-zeile');
    zeile.appendChild(tx('span', '', f[1]));
    var inp = document.createElement('input');
    inp.className = 'finp';
    inp.value = werte[f[0]] || '';
    if (f[0] === 'datum') {
      inp.value = dvDatumEuropaeisch(inp.value);
      inp.placeholder = 'TT.MM.JJJJ';
    }
    inp.oninput = function () { uebernehmen(dvKopfSetzen(DV.teile[0], f[0], inp.value)); };
    zeile.appendChild(inp);
    form.appendChild(zeile);
  });

  var rest = dvKopfRest(DV.teile[0]);
  if (rest) {
    var block = mk('label', 'dv-kopf-zeile');
    block.appendChild(tx('span', '', 'Text vor der ersten Aufgabe'));
    var feld = document.createElement('textarea');
    feld.className = 'finp';
    feld.rows = 6;
    feld.value = rest;
    feld.oninput = function () { uebernehmen(dvKopfRestSetzen(DV.teile[0], feld.value)); };
    block.appendChild(feld);
    form.appendChild(block);
  }
}

// Nach dem Umordnen: ganzen Text neu bauen und alles auffrischen.
function dvAbschnitteGeaendert() {
  dvTeileUebernehmen();
  localStorage.setItem('dv_quelle', DV.quelle);
  dvEditorZeigen();
  dvUpdate();
}

// Jeder Abschnitt endet mit einer Leerzeile, damit beim Tauschen nichts
// aneinanderklebt.
function dvMitLeerzeile(text) {
  return text === '' ? '' : text.replace(/\n*$/, '\n');
}

function dvAufgabeNeu() {
  DV.teile = DV.teile.map(dvMitLeerzeile);
  DV.teile.push('## Aufgabe ');
  DV.abschnitt = DV.teile.length - 1;
  dvAbschnitteGeaendert();
  var ta = document.getElementById('dv-ta');
  ta.focus();
  ta.setSelectionRange(ta.value.length, ta.value.length);
}

function dvAufgabeVerschieben(richtung) {
  var i = DV.abschnitt, j = i + richtung;
  if (i < 1 || j < 1 || j >= DV.teile.length) return;
  DV.teile = DV.teile.map(dvMitLeerzeile);
  var t = DV.teile[i]; DV.teile[i] = DV.teile[j]; DV.teile[j] = t;
  DV.abschnitt = j;
  dvAbschnitteGeaendert();
}

function dvAufgabeLoeschen() {
  var i = DV.abschnitt;
  if (i < 1) return;
  if (!confirm('Aufgabe ' + i + ' mit ihrem ganzen Text löschen?')) return;
  DV.teile.splice(i, 1);
  DV.abschnitt = Math.min(i, DV.teile.length - 1);
  dvAbschnitteGeaendert();
}

// Bildkennungen, die in einem Text verwendet werden.
function dvBildKennungen(text) {
  var ids = [], re = /!\[[^\]]*\]\(([^)\s]+)/g, m;
  while ((m = re.exec(text))) ids.push(m[1]);
  return ids;
}

// Datei laden, während ein Aufgabenreiter offen ist: nur diese Aufgabe
// ersetzen. Rückgabe false = der Aufrufer soll das ganze Dokument ersetzen.
function dvAufgabeAusDatei(roh, name, ziel) {
  var text = String(roh).replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '');
  var kopf = dvKopfHerausloesen(text);
  var teile = dvTeilen(kopf ? kopf.rest : text);
  var aufgaben = teile.slice(1);

  if (!aufgaben.length) {
    alert('In „' + name + '" gibt es keine Zeile mit „## Aufgabe". Es wurde nichts geändert.');
    return true;
  }
  if (aufgaben.length > 1) {
    return !confirm('„' + name + '" enthält ' + aufgaben.length + ' Aufgaben.\n\n'
      + 'OK: die GANZE Klausur durch die Datei ersetzen.\nAbbrechen: nichts ändern.');
  }

  // Text vor der Überschrift (z.B. Kommentare) nicht verlieren.
  var neu = aufgaben[0];
  if (teile[0].trim()) neu = neu.replace(/\n*$/, '\n\n') + teile[0].trim() + '\n';

  var fehlend = dvBildKennungen(DV.teile[ziel]).filter(function (id) {
    return dvBildKennungen(neu).indexOf(id) < 0;
  }).length;
  if (!confirm('Aufgabe ' + ziel + ' durch „' + name + '" ersetzen?\nDie anderen Aufgaben bleiben unverändert.'
    + (fehlend ? '\n\nAchtung: ' + fehlend + (fehlend === 1 ? ' Bild' : ' Bilder')
      + ' der jetzigen Aufgabe kommt in der Datei nicht vor.' : ''))) return true;

  if (kopf) {
    var vorhanden = dvKopfLesen(DV.teile[0]);
    var belegt = Object.keys(vorhanden).some(function (k) { return vorhanden[k]; });
    if (!belegt || confirm('Die Datei enthält Kopfdaten. Sollen sie den bisherigen Kopf ersetzen?')) {
      Object.keys(kopf.werte).forEach(function (k) {
        DV.teile[0] = dvKopfSetzen(DV.teile[0], k, kopf.werte[k]);
      });
    }
  }

  DV.teile[ziel] = dvMitLeerzeile(dvBilderAusTextAuslagern(neu));
  DV.abschnitt = ziel;
  dvTeileUebernehmen();
  localStorage.setItem('dv_quelle', DV.quelle);
  dvBilderSpeichern();
  dvFeldNeu();
  dvUpdate();
  return true;
}

// Steht im Feld nur die von "+" vorbereitete Überschrift und wird eine ganze
// Aufgabe eingefügt, ersetzt sie diese – sonst entstünde "## Aufgabe ## Aufgabe".
function dvVorEinfuegen(e) {
  var ta = e.target;
  if (!DV.reiterModus || ta.value.trim() !== '## Aufgabe') return;
  var neu = (e.clipboardData && e.clipboardData.getData('text/plain')) || '';
  if (/^\s*(##\s|---)/.test(neu)) ta.select();
}

// Nach dem Einfügen aus der Zwischenablage: Kopfdaten in den Kopf, mehrere
// Aufgaben auf eigene Reiter verteilen.
function dvNachEinfuegen() {
  var ta = document.getElementById('dv-ta');
  if (!ta || !DV.reiterModus || DV.abschnitt === 0) return;
  var text = ta.value.replace(/^\n+/, '');
  var kopf = dvKopfHerausloesen(text);
  var anzahl = text.split('\n').filter(function (z) { return DV_UEBERSCHRIFT.test(z); }).length;
  if (!kopf && anzahl < 2) return;
  if (kopf) {
    text = kopf.rest;
    var vorhanden = dvKopfLesen(DV.teile[0]);
    var belegt = Object.keys(vorhanden).some(function (k) { return vorhanden[k]; });
    if (!belegt || confirm('Der eingefügte Text enthält Kopfdaten. Sollen sie den bisherigen Kopf ersetzen?')) {
      Object.keys(kopf.werte).forEach(function (k) {
        DV.teile[0] = dvKopfSetzen(DV.teile[0], k, kopf.werte[k]);
      });
    }
  }
  DV.teile[DV.abschnitt] = text;
  dvTeileUebernehmen();
  localStorage.setItem('dv_quelle', DV.quelle);
  dvFeldNeu();
  dvUpdate();
}
