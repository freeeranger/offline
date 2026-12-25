import { useState } from 'react';
import { useColorScheme } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import Offline from '../specs/NativeOffline';
import { Categories } from './Categories';
import { Category } from './Category';
import { Day } from './Day';
import { Goals } from './Goals';
import { History } from './History';
import { Home } from './Home';
import { Navigation, type Route } from './navigation';
import { PickColor } from './PickColor';
import { SetGoal } from './SetGoal';
import { Settings } from './Settings';
import { Sort } from './Sort';
import { ColorsContext, palettes } from './theme';
import { CategoriesProvider } from './useCategories';
import { GoalsProvider } from './useGoals';

export default function App() {
  const system = useColorScheme();
  const [theme, setTheme] = useState(() => Offline.getTheme());
  const dark = theme === 'System' ? system !== 'light' : theme === 'Dark';

  const changeTheme = (next: string) => {
    setTheme(next);
    Offline.setTheme(next);
  };

  const render = (route: Route) => {
    switch (route.name) {
      case 'day':
        return <Day {...route} />;
      case 'history':
        return <History app={route.app} />;
      case 'settings':
        return <Settings theme={theme} onTheme={changeTheme} />;
      case 'categories':
        return <Categories />;
      case 'category':
        return <Category id={route.id} app={route.app} />;
      case 'color':
        return <PickColor {...route} />;
      case 'sort':
        return <Sort app={route.app} />;
      case 'goals':
        return <Goals />;
      case 'goal':
        return <SetGoal id={route.id} />;
    }
  };

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ColorsContext.Provider value={dark ? palettes.dark : palettes.light}>
        <CategoriesProvider>
          <GoalsProvider>
            <Navigation home={<Home />} render={render} />
          </GoalsProvider>
        </CategoriesProvider>
      </ColorsContext.Provider>
    </SafeAreaProvider>
  );
}
