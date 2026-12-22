# Klouzák

Logická oddychovka v prohlížeči. Swipe nebo šipky/WASD pošle všechny kameny stejným směrem a ony kloužou, dokud do něčeho nenarazí. Cílem je dostat každý kámen na pole se stejným tvarem a barvou.

- Ovládání: swipe, šipky, WASD, Z = zpět, R = znovu
- Úrovně se generují donekonečna z čísla úrovně (stejné číslo = stejná úroveň pro všechny)
- Generátor v `js/levels.js` náhodně zamíchá kameny od cílů a prohledáváním stavů (BFS) spočítá optimální řešení
- Statistiky (jako ve Wordle): počet dokončených úrovní a rozložení podle toho, o kolik tahů hráč překročil optimum
- Postup a statistiky se ukládají do `localStorage`
