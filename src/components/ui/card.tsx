import * as React from "react"

import { cn } from "@/lib/utils"

function Card({
  className,
  size = "default",
  surface = "panel",
  ...props
}: React.ComponentProps<"div"> & { size?: "default" | "sm"; surface?: "panel" | "plain" }) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn(
        // 휴대폰에서는 카드 안쪽 여백을 줄인다. 화면 여백·카드 여백·카드 안 상자 여백이 양옆으로 겹쳐, 375px 화면에 글이 250px
        // 폭으로 갇혀 답답해 보였다(2026-11-04 팀 의견: "모바일에서 좌우 중첩 패딩 때문에 답답해 보임").
        "group/card flex flex-col text-sm text-card-foreground",
        surface === "panel"
          ? "gap-(--card-spacing) overflow-hidden rounded-xl bg-card py-(--card-spacing) shadow-xs ring-1 ring-foreground/10 [--card-spacing:--spacing(4)] sm:[--card-spacing:--spacing(6)] has-[>img:first-child]:pt-0 data-[size=sm]:[--card-spacing:--spacing(3)] sm:data-[size=sm]:[--card-spacing:--spacing(4)] *:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl"
          : "gap-3 [--card-spacing:0px]",
        className
      )}
      {...props}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        // 단추(CardAction)는 넓은 화면에서 제목 오른쪽에 둔다. 휴대폰에서는 제목과 설명이 좁은 세로 띠로 밀려나, 설명 아래 줄로 내린다.
        "group/card-header @container/card-header grid auto-rows-min items-start gap-1 px-(--card-spacing) sm:has-data-[slot=card-action]:grid-cols-[1fr_auto] sm:has-data-[slot=card-description]:grid-rows-[auto_auto] [.border-b]:pb-(--card-spacing)",
        className
      )}
      {...props}
    />
  )
}

// 카드 제목은 화면 제목(머리글의 h1) 바로 아래 단계인 h2다. 화면 읽기 프로그램이 제목만 골라 건너뛸 때 카드마다 멈춘다.
function CardTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return (
    <h2
      data-slot="card-title"
      className={cn(
        "font-heading text-base leading-normal font-medium group-data-[size=sm]/card:text-sm",
        className
      )}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "mt-1 self-start justify-self-start sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:mt-0 sm:justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("flex flex-col gap-3 px-(--card-spacing)", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "flex items-center px-(--card-spacing) [.border-t]:pt-(--card-spacing)",
        className
      )}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
