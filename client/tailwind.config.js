// Tailwind can only apply opacity modifiers (bg-primary/10) to a variable when it
// is told where the alpha goes; a bare var() makes those classes emit nothing.
const token = (name) =>
	`color-mix(in oklab, var(${name}) calc(<alpha-value> * 100%), transparent)`

/** @type {import('tailwindcss').Config} */
export default {
	darkMode: ["class"],
	content: [
		"./index.html",
		"./src/**/*.{js,ts,jsx,tsx}",
	],
	theme: {
		extend: {
			fontFamily: {
				sans: ['"Schibsted Grotesk"', 'system-ui', 'sans-serif'],
				mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace']
			},
			borderRadius: {
				DEFAULT: 'var(--radius)',
				sm: 'max(0px, calc(var(--radius) - 3px))',
				md: 'var(--radius)',
				lg: 'var(--radius)',
				xl: 'var(--radius)',
				'2xl': 'var(--radius)'
			},
			borderWidth: {
				DEFAULT: 'var(--line)'
			},
			boxShadow: {
				sm: 'var(--shadow-sm)',
				DEFAULT: 'var(--shadow-base)',
				md: 'var(--shadow-md)',
				lg: 'var(--shadow-lg)',
				xl: 'var(--shadow-xl)'
			},
			textColor: {
				primary: {
					DEFAULT: token('--primary-ink'),
					foreground: token('--primary-foreground')
				},
				changed: {
					DEFAULT: token('--changed-ink'),
					foreground: token('--changed-foreground')
				}
			},
			colors: {
				background: token('--background'),
				foreground: token('--foreground'),
				card: {
					DEFAULT: token('--card'),
					foreground: token('--card-foreground')
				},
				popover: {
					DEFAULT: token('--popover'),
					foreground: token('--popover-foreground')
				},
				primary: {
					DEFAULT: token('--primary'),
					foreground: token('--primary-foreground')
				},
				secondary: {
					DEFAULT: token('--secondary'),
					foreground: token('--secondary-foreground')
				},
				muted: {
					DEFAULT: token('--muted'),
					foreground: token('--muted-foreground')
				},
				accent: {
					DEFAULT: token('--accent'),
					foreground: token('--accent-foreground')
				},
				destructive: {
					DEFAULT: token('--destructive'),
					foreground: token('--destructive-foreground')
				},
				changed: token('--changed'),
				sun: {
					DEFAULT: token('--sun'),
					foreground: token('--sun-foreground')
				},
				sky: {
					DEFAULT: token('--sky'),
					foreground: token('--sky-foreground')
				},
				success: token('--success'),
				border: token('--border'),
				input: token('--input'),
				ring: token('--ring'),
				chart: {
					'1': token('--chart-1'),
					'2': token('--chart-2'),
					'3': token('--chart-3'),
					'4': token('--chart-4'),
					'5': token('--chart-5')
				},
				sidebar: {
					DEFAULT: token('--sidebar-background'),
					foreground: token('--sidebar-foreground'),
					primary: token('--sidebar-primary'),
					'primary-foreground': token('--sidebar-primary-foreground'),
					accent: token('--sidebar-accent'),
					'accent-foreground': token('--sidebar-accent-foreground'),
					border: token('--sidebar-border'),
					ring: token('--sidebar-ring')
				}
			}
		}
	},
	plugins: [require("tailwindcss-animate")],
}

