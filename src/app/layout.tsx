import type { Metadata } from 'next';
import './globals.css';
import './reference.css';
export const metadata: Metadata = { title: 'Planilha Preditiva — decisões, célula por célula', description: 'Escreva o título da coluna. O Jev lê os dados e preenche a planilha com decisões estruturadas.' };
export default function Layout({ children }: { children: React.ReactNode }) { return <html lang="pt-BR"><body>{children}</body></html>; }
