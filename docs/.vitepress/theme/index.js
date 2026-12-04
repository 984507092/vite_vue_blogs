import DefaultTheme from 'vitepress/theme'
import Layout from './Layout.vue'
import MechanismDiagram from '../../components/MechanismDiagram.vue'
import autoRegister from '../../components/formatStyle/autoRegister'
import '../style/index.scss'
import 'virtual:uno.css'

export default {
  extends: DefaultTheme,
  Layout,
  enhanceApp({ app }) {
    app.component('MechanismDiagram', MechanismDiagram)
    app.use(autoRegister)
  },
}
