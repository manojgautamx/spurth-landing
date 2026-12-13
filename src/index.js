import './fonts';
import { AppRegistry } from 'react-native';
import LandingPage from './LandingPage';

AppRegistry.registerComponent('SpurthLanding', () => LandingPage);
AppRegistry.runApplication('SpurthLanding', {
  rootTag: document.getElementById('root'),
});
