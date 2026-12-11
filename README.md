# JSOr: JSON Orchestrator

Ferramenta para navegador que inspeciona, edita e reexecuta eventos JSON. É um front-end puro: não há backend, banco de dados nem API. O estado fica no `localStorage` do navegador.

## Stack

- React 18, TypeScript e Vite
- PatternFly 6
- Monaco Editor
- Zustand, TanStack Virtual e uuid

## Desenvolvimento local

Requisitos: Node.js 20 ou superior.

```bash
npm ci          # instala as dependências
npm run dev     # sobe o servidor em http://localhost:5173
npm run typecheck
npm run build   # gera dist/
npm run preview
```

## Red Hat OpenShift Dev Spaces

O `devfile.yaml` na raiz define o workspace:

- Imagem: `quay.io/devfile/universal-developer-image` (UBI9)
- Endpoint `vite` na porta 5173, exposto como público e em HTTPS
- Comando `install` (`npm ci`) e comando `dev` (`npm run dev`)

Para abrir o workspace, use o link de criação de workspace a partir deste repositório no seu cluster Dev Spaces, depois execute o comando `install` e, em seguida, `dev`. A URL do endpoint `vite` aparece na lista de endpoints do workspace.

## Estrutura

- `App.tsx`, `main.tsx`, `index.html`: ponto de entrada do app
- `components/`: componentes React
- `store/`: estado global com Zustand
- `types/`, `utils/`: tipos e funções auxiliares
- `styles/`: estilos globais

## Variáveis de ambiente

Arquivos `.env.local` não são versionados. Crie o seu localmente se precisar de configuração própria.
