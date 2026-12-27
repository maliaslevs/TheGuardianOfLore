import alchemy from './alchemy';
import cathedral from './cathedral';
import clockwork from './clockwork';
import desert from './desert';
import { createHall } from './hall';
import hive from './hive';
import hoard from './hoard';
import ice from './ice';
import mushroom from './mushroom';
import reef from './reef';
import temple from './temple';
import train from './train';
import treehouse from './treehouse';

// Twelve more kinds of control room. How each is built is in the file named
// after it, its settings are in designs.js, and what they share is in hall.js.
const SPECS = { reef, treehouse, clockwork, ice, alchemy, temple, desert, cathedral, mushroom, hoard, train, hive };
export const createWorld = (theme) => (size) => createHall(SPECS[theme], size);
export const worldSpec = (theme) => SPECS[theme];
