import React, {FormEvent, useEffect, useMemo, useRef, useState} from "react";
import {z} from "zod";
import {BingoBall, BingoBallSchema, BingoCardSchema, BingoCardType} from "../../types/bingo";
import {API_URL_BINGO_BALLS_LIST, API_URL_BINGO_CARDS_LIST} from "../../constants";
import {useDataFetching} from "../../hooks/dataFetcher";
import {BingoCard} from "../index.ts";
import {Board, LatestBall, Prizes, PRIZE_KEYS, PRIZES, TombolaAlert, useFit, usePrizeStatus, useWinners, Winners, WinPopup} from "../Game/Game.tsx";

const REFRESH_MS = 5000;
const STORAGE_KEY = "tombola-aup-player-id";

/** L'ID salvato sul dispositivo: serve a non doverlo reinserire se si ricarica la pagina o si cambia app */
function loadSavedId(): string | null {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        return saved && /^\d{6}$/.test(saved) ? saved : null;
    } catch {
        return null;   // memoria del browser non disponibile (navigazione privata, ecc.)
    }
}

function saveId(id: string | null) {
    try {
        if (id) localStorage.setItem(STORAGE_KEY, id);
        else localStorage.removeItem(STORAGE_KEY);
    } catch {
        // niente da fare: si dovrà reinserire l'ID
    }
}

/** Numeri usciti, dal primo all'ultimo, aggiornati ogni pochi secondi. */
export function useDrawnNumbers() {
    const {data, error, mutate} = useDataFetching<BingoBall[]>(API_URL_BINGO_BALLS_LIST, z.array(BingoBallSchema));
    useEffect(() => {
        const id = setInterval(() => void mutate(), REFRESH_MS);
        return () => clearInterval(id);
    }, [mutate]);
    // L'ordine di estrazione arriva già dal backend (la data è in un formato che il browser non sa ordinare)
    const numbers = useMemo(() => (data ?? []).map((b) => b.number), [data]);
    return {numbers, error, ready: data !== undefined, refresh: mutate};
}

/** 0 = niente, 1 = ambo ... 4 = cinquina, 5 = tombola */
function prizeLevel(cards: BingoCardType[]): number {
    let level = 0;
    for (const {card} of cards) {
        for (const row of card) {
            const hits = row.filter((c) => c.crossed_out && c.number !== "0").length;
            if (hits >= 2) level = Math.max(level, Math.min(hits, 5) - 1);
        }
        if (card.every((row) => row.every((c) => c.number === "0" || c.crossed_out))) level = 5;
    }
    return level;
}

export const Projector: React.FC = () => {
    const {numbers, error} = useDrawnNumbers();
    const {winners, denied} = useWinners(false, true);   // proiettore: niente nomi né matricole
    const {status: prizeStatus} = usePrizeStatus(null, true);
    const content = useFit();
    // tombola: avviso a tutto schermo finché c'è un vincitore; "Chiudi" lo nasconde fino a che le cartelle vincenti cambiano
    const tombola = winners.filter((w) => String(w.type_of_win).toUpperCase() === "TOMBOLA").map((w) => String(w.card));
    const tombolaKey = tombola.join(",");
    const [closedKey, setClosedKey] = useState("");
    return (
        <main className="xm-page">
            {tombola.length > 0 && tombolaKey !== closedKey && <TombolaAlert cards={tombola} onClose={() => setClosedKey(tombolaKey)}/>}
            <div className="xm-fit" ref={content}>
                {error && <p className="xm-center">Connessione con il server assente, riprovo…</p>}
                <div className="xm-projector">
                    <div className="xm-column">
                        <LatestBall numbers={numbers}/>
                        <Winners winners={winners} denied={denied} counts={prizeStatus}/>
                    </div>
                    <section className="xm-panel"><h2>Tabellone · {numbers.length} di 90</h2><Board numbers={numbers}/></section>
                </div>
            </div>
        </main>
    );
};

const BingoCardsList: React.FC = () => {
    const [searchTerm, setSearchTerm] = useState(() => loadSavedId() ?? "");
    const [playerId, setPlayerId] = useState<string | null>(loadSavedId);
    const [win, setWin] = useState<string | null>(null);
    const seenWon = useRef<{ id: string; won: boolean[] } | null>(null);

    const {numbers, error: ballsError} = useDrawnNumbers();
    const {data, error: cardsError, isLoading, mutate} = useDataFetching<BingoCardType[]>(
        playerId ? `${API_URL_BINGO_CARDS_LIST}?player_id=${encodeURIComponent(playerId)}` : null,
        z.array(BingoCardSchema)
    );

    const cards = useMemo(() => {
        const drawn = new Set(numbers.map(String));
        return (data ?? []).map((c) => ({
            ...c,
            card: c.card.map((row) => row.map((cell) => ({...cell, crossed_out: cell.crossed_out || drawn.has(cell.number)}))),
        }));
    }, [data, numbers]);

    const level = prizeLevel(cards);
    // il server dice se il codice scritto era un ID o una matricola (finché non arriva: "il codice")
    const access = data?.[0]?.accesso;
    const accessLabel = access === "matricola" ? "la matricola" : access === "ID" ? "l'ID" : "il codice";
    const {status: prizeStatus} = usePrizeStatus(playerId);

    // Festeggia solo quando il server registra una vittoria vera (non i numeri sulle cartelle) mentre si sta giocando
    useEffect(() => {
        if (!playerId || Object.keys(prizeStatus).length === 0) return;
        const won = PRIZE_KEYS.map((key) => !!prizeStatus[key]?.won);
        const before = seenWon.current;
        if (before?.id === playerId) {
            const newly = won.findIndex((w, i) => w && !before.won[i]);
            if (newly >= 0) setWin(PRIZES[newly]);
        }
        seenWon.current = {id: playerId, won};
    }, [playerId, prizeStatus]);

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const id = searchTerm.trim();
        if (!id) return;
        setWin(null);
        setPlayerId(id);
        saveId(id);
        void mutate();
    };

    const changeId = () => {
        saveId(null);
        seenWon.current = null;
        setWin(null);
        setPlayerId(null);
        setSearchTerm("");
    };

    return (
        <main className="xm-page">
            <section className="xm-panel">
                <h2>{playerId ? `Stai giocando con ${accessLabel} ${playerId}` : "Inserisci il tuo ID o la tua matricola per scoprire le cartelle"}</h2>
                <form className="xm-form" onSubmit={submit}>
                    <input aria-label="ID o matricola" maxLength={20} placeholder="ID o matricola"
                           value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}/>
                    <button className="xm-button" type="submit" disabled={!searchTerm.trim()}>Entra in gioco</button>
                    {playerId && <button className="xm-button" type="button" onClick={changeId}>Cambia ID o matricola</button>}
                </form>
            </section>

            {(ballsError || cardsError) && (
                <p className="xm-center" role="alert">Non riesco a collegarmi al server. Riprovo tra poco…</p>
            )}

            <div className="xm-layout">
                <div className="xm-side">
                <div className="xm-area-ball"><LatestBall numbers={numbers}/></div>
                <div className="xm-area-extra">
                    {cards.length > 0 && <Prizes level={level} status={prizeStatus}/>}
                    <details className="xm-panel">
                        <summary>Tabellone · {numbers.length} di 90 numeri usciti</summary>
                        <Board numbers={numbers}/>
                    </details>
                </div>
                </div>

                <div className="xm-area-cards">
                    {!playerId && <p className="xm-panel xm-center">Qui compariranno le tue cartelle.</p>}
                    {isLoading && <p className="xm-center">Carico le cartelle…</p>}
                    {data && cards.length === 0 && <p className="xm-center">Nessuna cartella trovata per questo ID o matricola.</p>}
                    <div className="xm-cards">
                        {cards.map((card) => (
                            <BingoCard key={card.card_id} card={card} visible={false} onClose={() => setWin(null)}/>
                        ))}
                    </div>
                </div>
            </div>

            {win && <WinPopup prize={win} onClose={() => setWin(null)}/>}
        </main>
    );
};

export default BingoCardsList;
