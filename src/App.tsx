import React from 'react';
import {BingoCardsList, Footer, Header} from './components';
import {Projector} from './components/BingoCardsList/BingoCardsList.tsx';
import {Snow} from './components/Game/Game.tsx';
import Links from './components/Links/Links.tsx';
import Regia from './components/Regia/Regia.tsx';
import './theme.css';

// ?proiettore = schermata per l'aula, ?regia = pagina per chi conduce, ?link = elenco dei link utili
const params = new URLSearchParams(window.location.search);
const Page = params.has('link') ? Links : params.has('regia') ? Regia : params.has('proiettore') ? Projector : BingoCardsList;

const App: React.FC = () => (
    <>
        <Snow />
        <Header />
        <Page />
        <Footer />
    </>
);

export default App;
