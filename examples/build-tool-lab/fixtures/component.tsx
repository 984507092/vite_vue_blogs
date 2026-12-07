type Props = { title: string };
export function Heading({ title }: Props) {
  return <h1 data-topic="build">{title}</h1>;
}
