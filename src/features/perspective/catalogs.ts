import type { IconName } from '../../ui/Icon';
import connection from './catalogs/connection.json';
import curiosity from './catalogs/curiosity.json';
import home from './catalogs/home.json';
import learning from './catalogs/learning.json';
import making from './catalogs/making.json';
import movement from './catalogs/movement.json';

type ActivityFamily = {
  id: string;
  topics: string[];
  tasks: { minutes: number; one: string; many: string }[];
};

export const activityCatalogs = [
  { icon: 'heart', families: connection },
  { icon: 'spark', families: curiosity },
  { icon: 'layers', families: home },
  { icon: 'idea', families: learning },
  { icon: 'play', families: making },
  { icon: 'sun', families: movement },
] satisfies { icon: IconName; families: ActivityFamily[] }[];
