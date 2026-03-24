import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        body: ["var(--font-inter)", "system-ui", "sans-serif"],
      },

      fontSize: {
        // Headings
        "heading-xxl": [
          "2rem",
          { lineHeight: "2.25rem", letterSpacing: "0em" },
        ],
        "heading-xl": ["1.75rem", { lineHeight: "2rem", letterSpacing: "0em" }],
        "heading-lg": [
          "1.5rem",
          { lineHeight: "1.75rem", letterSpacing: "0em" },
        ],
        "heading-md": [
          "1.25rem",
          { lineHeight: "1.5rem", letterSpacing: "0em" },
        ],
        "heading-sm": ["1rem", { lineHeight: "1.25rem", letterSpacing: "0em" }],
        "heading-xs": [
          "0.875rem",
          { lineHeight: "1.25rem", letterSpacing: "0em" },
        ],
        "heading-xxs": [
          "0.75rem",
          { lineHeight: "1rem", letterSpacing: "0em" },
        ],

        // Body sizes
        "body-large": ["1rem", { lineHeight: "1.5rem", letterSpacing: "0em" }],
        "body-medium": [
          "0.875rem",
          { lineHeight: "1.25rem", letterSpacing: "0em" },
        ],
        "body-small": ["0.75rem", { lineHeight: "1rem", letterSpacing: "0em" }],
        "body-smallest": [
          "0.70rem",
          { lineHeight: "1rem", letterSpacing: "-0.31px" },
        ],
      },

      spacing: {
        "para-lg": "1rem",
        "para-md": "0.75rem",
        "para-sm": "0.5rem",
      },

      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },

      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },

      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },

      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
