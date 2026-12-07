import { defineConfig } from 'vitepress'
import { fileURLToPath } from 'node:url'
import UnoCSS from 'unocss/vite'
import viteCompression from 'vite-plugin-compression'
import sidebar from './plugin/sidebar_blog.js'
import { learningDomains, learningPaths } from '../common/learning-paths.mjs'

export default defineConfig({
  lang: 'zh-CN',
  base: '/vite_vue_blogs/',
  title: '鹤鸣的数字花园',
  description: '按计算机基础、前端、后端、运维与全栈整理学习和实践，每阶段、每知识点独立成文，从基础走到项目。',
  head: [['link', { rel: 'icon', href: '/vite_vue_blogs/logo.png' }]],
  lastUpdated: true,
  cacheDir: fileURLToPath(new URL('../../.design/vite-cache', import.meta.url)),
  markdown: { image: { lazyLoading: true } },
  vite: {
    plugins: [
      UnoCSS(),
      viteCompression({
        ext: '.gz',
        threshold: 10240,
        algorithm: 'gzip',
        deleteOriginFile: false,
        filter: (source) => !/\.(jpg|jpeg|png|gif|webp|svg)$/i.test(source),
      }),
    ],
    build: { target: 'es2015', minify: 'esbuild' },
  },
  assetsDir: 'static',
  themeConfig: {
    logo: { src: '/logo.png', alt: '鹤鸣的数字花园' },
    siteTitle: '鹤鸣的数字花园',
    nav: [
      { text: '首页', link: '/' },
      { text: '学习路线', link: '/view/学习路线' },
      ...learningDomains.map(domain => ({
        text: domain.title,
        items: [
          { text: `${domain.title}学习路线`, link: `/view/学习路线.html#${domain.id}` },
          ...learningPaths.filter(course => course.domain === domain.id).flatMap(course => [
            { text: course.title, link: `/${course.directory}/index.html` },
            ...(course.navigationExtras || []).map(entry => ({ text: entry.title, link: `/${course.directory}/${entry.stage}/index.html` })),
          ]),
          { text: `${domain.title}全部笔记`, link: `/view/问题记录.html#domain=${domain.id}` },
        ],
      })),
      { text: '知识库', link: '/view/问题记录', activeMatch: '/view/问题记录' },
    ],
    sidebar,
    outlineTitle: '本页目录',
    outline: [2, 3],
    socialLinks: [{ icon: 'github', link: 'https://github.com/984507092', ariaLabel: '鹤鸣的 GitHub' }],
    footer: {
      message: '在记录中思考，在实践中生长。',
      copyright: '© 2023–present 鹤鸣 · 用心记录，持续生长',
    },
    search: {
      provider: 'local',
      options: {
        translations: {
          button: { buttonText: '搜索笔记', buttonAriaLabel: '搜索笔记' },
          modal: {
            displayDetails: '显示详细内容',
            resetButtonTitle: '清除搜索',
            backButtonTitle: '返回',
            noResultsText: '没有找到相关笔记，换个关键词试试',
            footer: { selectText: '打开', navigateText: '切换', closeText: '关闭' },
          },
        },
      },
    },
    docFooter: { prev: '上一篇', next: '下一篇' },
    lastUpdated: { text: '最近更新', formatOptions: { dateStyle: 'medium' } },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '文章目录',
    darkModeSwitchLabel: '切换阅读主题',
    lightModeSwitchTitle: '切换到浅色模式',
    darkModeSwitchTitle: '切换到深色模式',
    skipToContentLabel: '跳转到正文',
    notFound: {
      title: '这篇笔记还没找到',
      quote: '可能是链接有误，也可以回到知识库重新找找。',
      linkLabel: '回到首页',
      linkText: '回到首页',
    },
  },
})
