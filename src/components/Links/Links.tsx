import React, {useState} from "react";
import {ADMIN_URL} from "../../constants";

type Item = { name: string; note: string; url: string };

const here = window.location.origin;
const backend = new URL(ADMIN_URL).origin;
const admin = ADMIN_URL.endsWith("/") ? ADMIN_URL : ADMIN_URL + "/";

const GROUPS: { title: string; items: Item[] }[] = [
    {
        title: "Gioco",
        items: [
            {name: "Sito per gli studenti", note: "Da condividere: ognuno entra con il proprio ID", url: `${here}/`},
            {name: "Regia", note: "Estrai i numeri, iscrivi studenti, rifiuta i premi (serve il login dell'admin)", url: `${here}/?regia`},
            {name: "Proiettore", note: "Schermata per l'aula: ultimo numero, tabellone e vincitori", url: `${here}/?proiettore`},
        ],
    },
    {
        title: "Controllo",
        items: [
            {name: "Log delle estrazioni", note: "Cosa è successo a ogni numero, con l'esito dei premi", url: `${backend}/api/v1/bingo/log/`},
            {name: "Estrazione di consolazione", note: "Pesca una cartella tra quelle senza premi (JSON)", url: `${backend}/api/v1/bingo/consolation-draw/`},
        ],
    },
    {
        title: "Admin (dati)",
        items: [
            {name: "Pannello admin", note: "Accesso e panoramica", url: admin},
            {name: "Giocatori", note: "Iscritti e ID", url: `${admin}bingo/player/`},
            {name: "Cartelle", note: "Tutte le cartelle generate", url: `${admin}bingo/card/`},
            {name: "Vincitori", note: "Con premio e rifiutato sì/no", url: `${admin}bingo/winner/`},
            {name: "Combinazioni", note: "Ogni premio raggiunto da una cartella", url: `${admin}bingo/combination/`},
            {name: "Palline", note: "Numeri estratti e orario", url: `${admin}bingo/ball/`},
        ],
    },
];

const Links: React.FC = () => {
    const [copied, setCopied] = useState("");
    const copy = async (url: string) => {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(url);
            setTimeout(() => setCopied(""), 1500);
        } catch {
            window.prompt("Copia il link:", url);
        }
    };
    return (
        <main className="xm-page">
            {GROUPS.map((group) => (
                <section className="xm-panel" key={group.title}>
                    <h2>{group.title}</h2>
                    <ul className="xm-links">
                        {group.items.map((item) => (
                            <li key={item.url}>
                                <div>
                                    <a href={item.url} target="_blank" rel="noreferrer"><strong>{item.name}</strong></a>
                                    <small>{item.note}</small>
                                    <code>{item.url}</code>
                                </div>
                                <button className="xm-button" onClick={() => void copy(item.url)}>
                                    {copied === item.url ? "Copiato" : "Copia"}
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </main>
    );
};

export default Links;
