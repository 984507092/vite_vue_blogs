'use client';
import { useState } from 'react';
export function Counter({ initial = 0 }: { initial?: number }) {
  const [value, setValue] = useState(initial);
  return <button className="button secondary" onClick={() => setValue(current => current + 1)}>客户端计数：{value}</button>;
}
