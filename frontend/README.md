A modern frontend application built with Next.js, TypeScript, and shadcn/ui.

## Features

- ⚡️ Next.js 14 with App Router
- 🔷 TypeScript for type safety
- 🎨 shadcn/ui components
- 🎭 Tailwind CSS for styling
- ✅ Zod for form validation
- 🚀 Ready to deploy

## Getting Started

First, install the dependencies:

```bash
npm install
```

Then, run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Project Structure

```
.
├── src/
│   ├── app/          # Next.js app directory
│   ├── components/   # React components
│   │   └── ui/      # shadcn/ui components
│   └── lib/         # Utility functions
├── components.json   # shadcn/ui configuration
├── tailwind.config.ts
└── tsconfig.json
```

## Adding shadcn/ui Components

To add more shadcn/ui components, use:

```bash
npx shadcn@latest add [component-name]
```

For example:
```bash
npx shadcn@latest add input
npx shadcn@latest add form
npx shadcn@latest add dialog
```

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [shadcn/ui Documentation](https://ui.shadcn.com)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
