import React from 'react';

const Header: React.FC = () => (
    <header className="xm-header">
        <div className="xm-lights" aria-hidden="true">
            {Array.from({length: 24}, (_, i) => <span key={i}/>)}
        </div>
        <h1 className="xm-title">Tombola AUP</h1>
        <p>La grande tombola di Natale</p>
    </header>
);

export default Header;
