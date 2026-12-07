interface Identified {
  id: string
}

class Article implements Identified {
  constructor(
    readonly id: string,
    public title: string,
  ) {}

  rename(title: string): void {
    this.title = title
  }
}

const article: Article = new Article('a-1', '类型边界')
article.rename('运行时对象')
console.log(article.id, article.title)

class ArticleFactory {
  static from(input: { id: string; title: string }): Article {
    return new Article(input.id, input.title)
  }
}

const articleType: typeof Article = Article
const created = ArticleFactory.from({ id: 'a-2', title: '静态侧' })
console.log(articleType.name, created.title)
