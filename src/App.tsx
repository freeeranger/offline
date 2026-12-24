import { useState } from 'react';
import { useColorScheme } from 'react-native';
import { initialWindowMetrics, SafeAreaProvider } from 'react-native-safe-area-context';
import Offline from '../specs/NativeOffline';
import { Categories } from './Categories';
import { Category } from './Category';
import { Day } from './Day';
import { History } from './History';
import { Home } from './Home';
import { Navigation, type Route } from './navigation';
import { PickColor } from './PickColor';
import { Settings } from './Settings';
import { Sort } from './Sort';
import { ColorsContext, palettes } from './theme';
import { CategoriesProvider } from './useCategories';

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
    }
  };

  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ColorsContext.Provider value={dark ? palettes.dark : palettes.light}>
        <CategoriesProvider>
          <Navigation home={<Home />} render={render} />
        </CategoriesProvider>
      </ColorsContext.Provider>
    </SafeAreaProvider>
  );
}
