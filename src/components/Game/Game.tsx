import React, {useCallback, useEffect, useLayoutEffect, useRef, useState} from "react";
import {API_APP_URL} from "../../constants";

export const PRIZES = ["Ambo", "Terno", "Quaterna", "Cinquina", "Tombola"];

export const Snow: React.FC = () => (
    <div className="xm-snow" aria-hidden="true">
        {Array.from({length: 40}, (_, i) => (
            <i key={i} style={{left: `${(i * 37) % 100}%`, animationDuration: `${8 + (i % 7)}s`, animationDelay: `-${(i * 13) % 11}s`}}/>
        ))}
    </div>
);

export const LatestBall: React.FC<{ numbers: number[] }> = ({numbers}) => {
    const latest = numbers[numbers.length - 1];
    const previous = numbers.slice(-8, -1).reverse();
    return (
        <section className="xm-panel xm-center" aria-live="polite">
            <h2>Ultimo numero estratto</h2>
            {latest === undefined ? <p>L'estrazione sta per cominciare…</p> : (
                // la key fa ripartire l'animazione a ogni nuovo numero
                <div key={latest} className="xm-ball"><b>{latest}</b></div>
            )}
            <div className="xm-recent">{previous.map((n) => <span key={n}>{n}</span>)}</div>
        </section>
    );
};

export const Board: React.FC<{ numbers: number[] }> = ({numbers}) => {
    const drawn = new Set(numbers);
    return (
        <div className="xm-board">
            {Array.from({length: 90}, (_, i) => i + 1).map((n) => (
                <span key={n} className={drawn.has(n) ? "on" : ""} aria-label={drawn.has(n) ? `${n} uscito` : `${n}`}>{n}</span>
            ))}
        </div>
    );
};

export const PRIZE_KEYS = ["AMBO", "TERNA", "QUATERNA", "CINQUINA", "TOMBOLA"];

type PrizeStatus = Record<string, { count: number; limit: number; full: boolean; blocked: boolean; won: boolean; declined: boolean }>;

/** Per ogni premio: "full" = posti finiti, "blocked" = hai accettato il premio subito prima, "won" = lo hai vinto, "declined" = lo hai rifiutato */
export function usePrizeStatus(playerId: string | null, withoutPlayer = false) {
    // si ricorda per quale giocatore sono i dati, così cambiando ID non si vedono quelli del precedente
    const [loaded, setLoaded] = useState<{ forPlayer: string | null; data: PrizeStatus }>({forPlayer: null, data: {}});
    const refresh = useCallback(async () => {
        if (!playerId && !withoutPlayer) return;
        try {
            const query = playerId ? `?player_id=${encodeURIComponent(playerId)}` : "";
            const response = await fetch(`${API_APP_URL}/prizes-status/${query}`);
            if (response.ok) setLoaded({forPlayer: playerId, data: await response.json()});
        } catch {
            // server non raggiungibile: si riprova al giro successivo
        }
    }, [playerId, withoutPlayer]);
    useEffect(() => {
        void refresh();
        const id = setInterval(() => void refresh(), 5000);
        return () => clearInterval(id);
    }, [refresh]);
    const status: PrizeStatus = loaded.forPlayer === playerId ? loaded.data : {};
    return {status, refresh};
}

/** Oro = tuo (o raggiunto). Lucchetto viola = bloccato perché hai accettato il premio precedente.
 *  Rosso con ✕ = posti finiti. Sotto le caselle, una riga spiega i premi fatti sulle cartelle ma non validi. */
export const Prizes: React.FC<{ level: number; status?: PrizeStatus }> = ({level, status}) => {
    const items = PRIZES.map((name, i) => {
        const s = status?.[PRIZE_KEYS[i]];
        const won = !!s?.won;
        const declined = !!s?.declined && !won;          // rifiutato e non riottenuto: non conta più come tuo
        const reached = won || (i < level && !declined);
        const lock = !!s?.blocked && !won;               // hai accettato il premio subito prima
        const soldOut = !won && !lock && !!s?.full;      // posti finiti
        return {name, i, reached, lock, soldOut, madeOnCards: i < level && !declined && !won};
    });
    const notes = items.filter((x) => x.madeOnCards && (x.lock || x.soldOut)).map((x) =>
        x.lock ? `${x.name}: fatto, ma non vale perché hai già accettato ${PRIZES[x.i - 1]}.`
            : `${x.name}: fatto, ma i posti erano già finiti.`);
    return (
        <section className="xm-panel">
            <h2>I traguardi sulle tue cartelle</h2>
            <div className="xm-prizes">
                {items.map((x) => {
                    const title = x.lock ? "Hai già accettato il premio precedente: questo non lo puoi vincere"
                        : x.soldOut ? "Tutti i posti per questo premio sono stati assegnati" : undefined;
                    return (
                        <div key={x.name} className={x.lock ? "lock" : x.soldOut ? "off" : x.reached ? "on" : ""} title={title}>
                            <small>{x.lock ? "🔒" : x.soldOut ? "✕" : x.reached ? "★" : "\u00A0"}</small>
                            <span>{x.name}</span>
                        </div>
                    );
                })}
            </div>
            {notes.map((note) => <p className="xm-note" key={note}>{note}</p>)}
        </section>
    );
};

export const WinPopup: React.FC<{ prize: string; onClose: () => void }> = ({prize, onClose}) => (
    <div className="xm-win" role="dialog" aria-label={prize}>
        {Array.from({length: 60}, (_, i) => (
            <i key={i} aria-hidden="true" style={{left: `${(i * 17) % 100}%`, background: ["#ffd873", "#ff6b6b", "#6ee7a8", "#fff"][i % 4], animationDelay: `-${(i % 14) / 5}s`}}/>
        ))}
        <div>
            <h3>{prize}!</h3>
            <p>Sei tra i vincitori! Attendi le indicazioni di chi conduce la tombola.</p>
            <button className="xm-button" onClick={onClose}>Continua a giocare</button>
        </div>
    </div>
);

/** Avviso a tutto schermo per il proiettore: c'è una tombola, l'estrazione si ferma finché la Regia non verifica */
export const TombolaAlert: React.FC<{ cards: string[]; onClose: () => void }> = ({cards, onClose}) => (
    <div className="xm-win" role="alertdialog" aria-label="Tombola">
        {Array.from({length: 60}, (_, i) => (
            <i key={i} aria-hidden="true" style={{left: `${(i * 17) % 100}%`, background: ["#ffd873", "#ff6b6b", "#6ee7a8", "#fff"][i % 4], animationDelay: `-${(i % 14) / 5}s`}}/>
        ))}
        <div>
            <h3 style={{fontSize: "clamp(48px, 9vw, 120px)"}}>TOMBOLA!</h3>
            <p style={{fontSize: "clamp(22px, 3vw, 40px)", margin: "8px 0"}}><strong>Fermi tutti: qualcuno ha fatto tombola.</strong></p>
            <p style={{fontSize: "clamp(18px, 2.4vw, 32px)", margin: "8px 0"}}>Si sospende l'estrazione, stiamo verificando la cartella {cards.join(", ")}.</p>
            <button className="xm-button" onClick={onClose}>Chiudi</button>
        </div>
    </div>
);

type Winner = Record<string, unknown>;

/** Matricola del giocatore, se il backend la manda (solo l'admin riceve i vincitori) */
function matricolaOf(player: unknown): string {
    const m = player && typeof player === "object" ? (player as Record<string, unknown>).numero_matricola : null;
    return m ? String(m) : "";
}

/** Mostra un valore anche se il backend manda un oggetto annidato o solo un numero */
function label(value: unknown): string {
    if (value && typeof value === "object") {
        const o = value as Record<string, unknown>;
        return String(o.username ?? o.card_id ?? o.player_id ?? "?");
    }
    return String(value ?? "?");
}

/** Elenco vincitori, aggiornato ogni 5 secondi. Richiede l'accesso all'admin nello stesso browser.
 *  anonymous = elenco pubblico per il proiettore: solo premio e numero di cartella, senza nomi né matricole. */
export function useWinners(latestOnly = false, anonymous = false) {
    const [winners, setWinners] = useState<Winner[]>([]);
    const [denied, setDenied] = useState(false);
    const refresh = useCallback(async () => {
        try {
            const response = anonymous
                ? await fetch(`${API_APP_URL}/winners-public/`)
                : await fetch(`${API_APP_URL}/winners-list/${latestOnly ? "?latest=1" : ""}`, {credentials: "include"});
            setDenied(!anonymous && (response.status === 401 || response.status === 403));
            if (response.ok) setWinners(await response.json());
        } catch {
            // server non raggiungibile: si riprova al giro successivo
        }
    }, [latestOnly, anonymous]);
    useEffect(() => {
        void refresh();
        const id = setInterval(() => void refresh(), 5000);
        return () => clearInterval(id);
    }, [refresh]);
    return {winners, denied, refresh};
}

/** Quanti vincitori mostrare al massimo: i più recenti, così il resto della pagina non si restringe */
const MAX_WINNERS_SHOWN = 5;
const PRIZE_RANK: Record<string, number> = {AMBO: 1, TERNA: 2, QUATERNA: 3, CINQUINA: 4, TOMBOLA: 5};

/** Il backend ordina per tipo di premio (ordine alfabetico), non per tempo: qui mettiamo prima i premi più alti
 *  e, a parità di premio, i più recenti, poi teniamo solo i primi MAX_WINNERS_SHOWN */
function sortedWinners(winners: Winner[]): Winner[] {
    const rank = (w: Winner) => PRIZE_RANK[String(w.type_of_win).toUpperCase()] ?? 0;
    return winners
        .map((w, i) => ({w, i}))
        .sort((a, b) => rank(b.w) - rank(a.w) || b.i - a.i)
        .map((x) => x.w);
}

const recentWinners = (winners: Winner[]) => sortedWinners(winners).slice(0, MAX_WINNERS_SHOWN);

/** all = elenco completo con scorrimento (per la Regia, che deve poter rifiutare chiunque); altrimenti solo gli ultimi 5.
 *  counts = (proiettore) a sinistra quanti premi sono stati assegnati su quanti posti, a destra l'elenco. */
export const Winners: React.FC<{ winners: Winner[]; denied: boolean; onDecline?: (id: number) => void; all?: boolean; everyone?: boolean; footer?: React.ReactNode; counts?: PrizeStatus }> = ({winners, denied, onDecline, all, everyone, footer, counts}) => (
    <section className="xm-panel">
        <h2>{all ? (everyone ? "Tutti i vincitori" : "Vincitori dell'ultimo numero") : "Vincitori"}{all && winners.length > 0 ? ` · ${winners.length}` : ""}</h2>
        <div style={counts ? {display: "grid", gridTemplateColumns: "auto 1fr", gap: "0 28px", alignItems: "start"} : undefined}>
        {counts && Object.keys(counts).length > 0 && (
            <ul>
                {PRIZE_KEYS.map((key, i) => counts[key] && (
                    <li key={key}><strong>{PRIZES[i]}</strong> {counts[key].count}/{counts[key].limit}</li>
                ))}
            </ul>
        )}
        {denied ? <p className="xm-center">Accedi all'admin per vedere i vincitori.</p>
            : winners.length === 0 ? <p className="xm-center">{all ? (everyone ? "Ancora nessun vincitore." : "Nessun vincitore con l'ultimo numero.") : "Ancora nessuno."}</p> : (
                <ul className={all ? "xm-winners-all" : undefined}>
                    {(all ? sortedWinners(winners) : recentWinners(winners)).map((w, i) => (
                        <li key={i}>
                            <strong>{label(w.type_of_win)}</strong>{w.player !== undefined && <> · giocatore {label(w.player)}{onDecline && matricolaOf(w.player) ? ` (matr. ${matricolaOf(w.player)})` : ""}</>} · cartella {label(w.card)}
                            {onDecline && typeof w.id === "number" && (
                                <button className="xm-button" style={{padding: "2px 12px", marginLeft: 8, fontSize: "0.8em"}}
                                        onClick={() => onDecline(w.id as number)}>Rifiuta</button>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </div>
        {footer}
    </section>
);

/** Rimpicciolisce il contenuto quando non ci sta in altezza (solo su schermi larghi) */
export function useFit() {
    const content = useRef<HTMLDivElement>(null);
    const fit = useCallback(() => {
        const el = content.current;
        const page = el?.parentElement;
        if (!el || !page) return;
        el.style.zoom = "1";
        if (window.innerWidth < 800) return;
        const style = getComputedStyle(page);
        const available = page.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
        el.style.zoom = String(Math.min(1, available / el.offsetHeight));
    }, []);
    useLayoutEffect(fit);
    useEffect(() => {
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, [fit]);
    return content;
}
