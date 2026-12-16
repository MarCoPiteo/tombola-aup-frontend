import React, {FormEvent, useState} from "react";
import {ADMIN_URL, API_APP_URL} from "../../constants";
import {Board, LatestBall, PRIZE_KEYS, PRIZES, useFit, usePrizeStatus, useWinners, Winners} from "../Game/Game.tsx";
import {useDrawnNumbers} from "../BingoCardsList/BingoCardsList.tsx";

// Funziona dopo l'accesso su http://localhost:8000/admin/ nello stesso browser
async function api(path: string, body?: object) {
    const token = document.cookie.match(/(?:^|; )csrftoken=([^;]+)/)?.[1] ?? "";
    const response = await fetch(`${API_APP_URL}/${path}/`, {
        credentials: "include",   // manda i cookie di accesso anche quando le API stanno su un altro indirizzo
        ...(body && {
            method: "POST",
            headers: {"Content-Type": "application/json", "X-CSRFToken": token},
            body: JSON.stringify(body),
        }),
    });
    if (response.status === 401 || response.status === 403) {
        const detail = await response.text();
        throw new Error(`Accesso negato. Entra nell'admin e ricarica. (${detail.slice(0, 150)})`);
    }
    if (!response.ok) {
        const detail = await response.text();
        // errore di validazione sulla matricola (già usata): messaggio leggibile invece del JSON grezzo
        if (response.status === 400 && detail.includes("numero_matricola")) throw new Error("Questa matricola è già iscritta.");
        // 409: il server chiede di rifiutare prima i vincitori in più (messaggio già leggibile)
        const reason = (() => { try { return JSON.parse(detail).detail as string | undefined; } catch { return undefined; } })();
        if ((response.status === 409 || response.status === 404) && reason) throw new Error(reason);
        throw new Error(`Errore ${response.status}: ${detail.slice(0, 150)}`);
    }
    return response.json();
}

const Regia: React.FC = () => {
    const {numbers, refresh} = useDrawnNumbers();
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const [name, setName] = useState("");
    const [matricola, setMatricola] = useState("");
    const [showAll, setShowAll] = useState(false);
    const [addCode, setAddCode] = useState("");
    const [addHow, setAddHow] = useState(1);
    const [howMany, setHowMany] = useState(1);

    const {winners, denied, refresh: loadWinners} = useWinners(!showAll);
    const {status: prizes, refresh: refreshPrizes} = usePrizeStatus(null, true);
    const content = useFit();
    // vincitori in più dei posti: finché non si rifiutano, non si può estrarre
    const excess = PRIZE_KEYS.some((key) => !!prizes[key] && prizes[key].count > prizes[key].limit);

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setMessage("");
        try {
            await action();
        } catch (e) {
            setMessage((e as Error).message);
        } finally {
            setBusy(false);
        }
    };

    const draw = () => run(async () => {
        await api("balls-draw", {});
        await refresh();
        await loadWinners();
        await refreshPrizes();
    });

    const decline = (id: number) => run(async () => {
        await api(`winners-decline/${id}`, {});
        await loadWinners();
        await refreshPrizes();
    });

    const addPlayer = (event: FormEvent) => {
        event.preventDefault();
        void run(async () => {
            // la matricola è facoltativa: se è vuota non la mandiamo (un testo vuoto andrebbe in conflitto con l'unicità)
            const player = await api("player-create", {
                username: name.trim(),
                numero_di_cartelle: howMany,
                ...(matricola.trim() && {numero_matricola: matricola.trim()}),
            });
            // se la matricola coincideva con l'ID di un altro giocatore, è cambiato quell'ID: va ridato
            const changed = ((player.id_cambiati ?? []) as { username: string; vecchio: string; nuovo: string }[])
                .map((c) => ` ATTENZIONE: l'ID di ${c.username} è cambiato da ${c.vecchio} a ${c.nuovo}.`).join("");
            setMessage(`${name.trim()} iscritto. ID da consegnare: ${player.player_id}.${changed}`);
            setName("");
            setMatricola("");
        });
    };

    const addCards = (event: FormEvent) => {
        event.preventDefault();
        void run(async () => {
            const result = await api("player-add-cards", {player: addCode.trim(), numero_di_cartelle: addHow});
            setMessage(`${result.username}: aggiunte ${addHow} cartelle, ora ne ha ${result.cartelle}.`);
            setAddCode("");
        });
    };

    return (
        <main className="xm-page">
            <div className="xm-fit" ref={content}>
            <div className="xm-center">
                <button className="xm-button xm-draw" onClick={draw} disabled={busy || numbers.length >= 90 || excess}>
                    {busy ? "Attendi…" : numbers.length >= 90 ? "Numeri finiti" : excess ? "Rifiuta i vincitori in più" : "Estrai un numero"}
                </button>
                {message && <p role="alert">{message}</p>}
                {PRIZE_KEYS.map((key, i) => {
                    const p = prizes[key];
                    return p && p.count > p.limit
                        ? <p key={key} role="alert"><strong>{PRIZES[i]}</strong>: {p.count} vincitori su {p.limit} posti, rifiutane {p.count - p.limit}</p>
                        : null;
                })}
                <p><a href={ADMIN_URL} target="_blank" rel="noreferrer">Apri l'admin per accedere o gestire i dati</a></p>
            </div>

            <div className="xm-projector">
                <LatestBall numbers={numbers}/>
                <section className="xm-panel"><h2>Tabellone · {numbers.length} di 90</h2><Board numbers={numbers}/></section>
            </div>

            <div className="xm-projector">
                <Winners winners={winners} denied={denied} onDecline={decline} all everyone={showAll} footer={
                    <label className="xm-center" style={{display: "block", marginTop: 8, fontSize: "0.8em"}}>
                        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)}/> Mostra tutti i vincitori (per rifiutare un premio di prima)
                    </label>}/>
                <section className="xm-panel">
                    <h2>Iscrivi uno studente</h2>
                    <form className="xm-form" onSubmit={addPlayer}>
                        <input aria-label="Nome" placeholder="Nome e cognome" value={name} onChange={(e) => setName(e.target.value)}/>
                        <input aria-label="Matricola" placeholder="Matricola (facoltativa)" value={matricola}
                               onChange={(e) => setMatricola(e.target.value)}/>
                        <input aria-label="Numero di cartelle" type="number" min={1} value={howMany}
                               onChange={(e) => setHowMany(Number(e.target.value))}/>
                        <button className="xm-button" disabled={busy || !name.trim()}>Iscrivi</button>
                    </form>
                    <h2 style={{marginTop: 20}}>Aggiungi cartelle a uno studente</h2>
                    <form className="xm-form" onSubmit={addCards}>
                        <input aria-label="ID o matricola" placeholder="ID o matricola" value={addCode}
                               onChange={(e) => setAddCode(e.target.value)}/>
                        <input aria-label="Cartelle da aggiungere" type="number" min={1} value={addHow}
                               onChange={(e) => setAddHow(Number(e.target.value))}/>
                        <button className="xm-button" disabled={busy || !addCode.trim() || addHow < 1}>Aggiungi</button>
                    </form>
                </section>
            </div>
            </div>
        </main>
    );
};

export default Regia;
