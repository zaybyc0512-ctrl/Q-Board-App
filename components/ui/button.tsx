import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const buttonVariants = cva(
    "inline-flex items-center justify-center whitespace-nowrap rounded-full text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 shadow-sm active:scale-95 transition-transform duration-75",
    {
        variants: {
            variant: {
                default: "bg-blue-500 text-white hover:bg-blue-600 shadow-md",
                destructive:
                    "bg-red-500 text-white hover:bg-red-600 shadow-md",
                outline:
                    "border border-slate-200 bg-white text-slate-900 hover:bg-slate-100 hover:text-black",
                secondary:
                    "bg-indigo-100 text-indigo-900 hover:bg-indigo-200",
                ghost: "text-slate-900 hover:bg-slate-100 hover:text-black",
                link: "text-blue-500 underline-offset-4 hover:underline",
                pastelPink: "bg-pink-200 text-slate-900 hover:bg-pink-300 border-pink-100",
                pastelBlue: "bg-blue-200 text-slate-900 hover:bg-blue-300 border-blue-100",
                pastelGreen: "bg-emerald-200 text-slate-900 hover:bg-emerald-300 border-emerald-100",
                pastelYellow: "bg-yellow-100 text-slate-900 hover:bg-yellow-200 border-yellow-50",
            },
            size: {
                default: "h-10 px-4 py-2",
                sm: "h-9 rounded-full px-3",
                lg: "h-11 rounded-full px-8 text-lg",
                icon: "h-10 w-10",
            },
        },
        defaultVariants: {
            variant: "default",
            size: "default",
        },
    }
)

export interface ButtonProps
    extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
    asChild?: boolean
    variant?: "default" | "destructive" | "outline" | "secondary" | "ghost" | "link" | "pastelPink" | "pastelBlue" | "pastelGreen" | "pastelYellow" | null | undefined;
    size?: "default" | "sm" | "lg" | "icon" | null | undefined;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
    ({ className, variant, size, asChild = false, ...props }, ref) => {
        const Comp = asChild ? Slot : "button"
        return (
            <Comp
                className={cn(buttonVariants({ variant, size, className }))}
                ref={ref}
                {...props}
            />
        )
    }
)
Button.displayName = "Button"

export { Button, buttonVariants }
