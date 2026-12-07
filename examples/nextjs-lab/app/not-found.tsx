import Link from 'next/link';
export default function NotFound() {
  return <section className="empty"><p className="eyebrow">404</p><h1>没有找到这份内容</h1>
    <p>地址可能不存在，或这份笔记不属于当前用户。</p><Link className="button" href="/notes">返回我的笔记</Link></section>;
}
