import{j as e}from"./iframe-xfno1bAX.js";import{D as i,e as l,a as s,b as d,c,f as g,d as D,g as u}from"./dialog-DzFMnVxH.js";import{B as n}from"./button-kK-ZwjIn.js";import{I as p}from"./input-B_pC-Ius.js";import{L as h}from"./label--F58oxvM.js";import{T as x}from"./trash-2-yqQ0htiZ.js";import{T as j}from"./triangle-alert-CZscFkCK.js";import"./preload-helper-PPVm8Dsz.js";import"./index-DVaWjvrg.js";import"./index-C3Yb0qe7.js";import"./index-Gt7yKLt6.js";import"./index-GbP-nrNn.js";import"./index-Bl9lNURT.js";import"./index-CO7XxMCQ.js";import"./index-BG5L4eqG.js";import"./index-BhxH1TTT.js";import"./utils-DFkqoX9a.js";import"./bundle-mjs-Bbg69IUi.js";import"./x-BiS0nRQm.js";import"./createLucideIcon-Ct492c1d.js";import"./index-BP1BFjtu.js";import"./index-QTrI3xGD.js";const R={title:"UI/Dialog",component:i,tags:["autodocs"],parameters:{layout:"centered"}},a={render:()=>e.jsxs(i,{children:[e.jsx(l,{asChild:!0,children:e.jsx(n,{variant:"outline",children:"ダイアログを開く"})}),e.jsxs(s,{children:[e.jsxs(d,{children:[e.jsx(c,{children:"ダイアログタイトル"}),e.jsx(g,{children:"ダイアログの説明文です。操作に必要な情報を伝えます。"})]}),e.jsx("p",{className:"text-sm text-secondary-foreground",children:"ここにコンテンツが入ります。"}),e.jsxs(D,{children:[e.jsx(u,{asChild:!0,children:e.jsx(n,{variant:"outline",children:"閉じる"})}),e.jsx(n,{children:"確認"})]})]})]})},t={render:()=>e.jsxs(i,{children:[e.jsx(l,{asChild:!0,children:e.jsxs(n,{variant:"destructive",children:[e.jsx(x,{})," 削除"]})}),e.jsxs(s,{children:[e.jsxs(d,{children:[e.jsxs(c,{className:"flex items-center gap-2",children:[e.jsx(j,{className:"size-5 text-destructive"}),"教材を削除しますか？"]}),e.jsx(g,{children:"この操作は取り消せません。「ニューラルネットワーク入門」と関連するすべてのデータが完全に削除されます。"})]}),e.jsxs(D,{children:[e.jsx(u,{asChild:!0,children:e.jsx(n,{variant:"outline",children:"キャンセル"})}),e.jsx(n,{variant:"destructive",children:"削除する"})]})]})]})},r={render:()=>e.jsxs(i,{children:[e.jsx(l,{asChild:!0,children:e.jsx(n,{variant:"outline",children:"プロフィールを編集"})}),e.jsxs(s,{children:[e.jsxs(d,{children:[e.jsx(c,{children:"プロフィール編集"}),e.jsx(g,{children:"表示名とメールアドレスを変更できます。"})]}),e.jsxs("div",{className:"grid gap-4 py-2",children:[e.jsxs("div",{className:"grid gap-2",children:[e.jsx(h,{htmlFor:"name",children:"表示名"}),e.jsx(p,{id:"name",defaultValue:"田中 太郎"})]}),e.jsxs("div",{className:"grid gap-2",children:[e.jsx(h,{htmlFor:"email",children:"メールアドレス"}),e.jsx(p,{id:"email",type:"email",defaultValue:"tanaka@example.com"})]})]}),e.jsxs(D,{children:[e.jsx(u,{asChild:!0,children:e.jsx(n,{variant:"outline",children:"キャンセル"})}),e.jsx(n,{children:"保存"})]})]})]})},o={render:()=>e.jsxs(i,{children:[e.jsx(l,{asChild:!0,children:e.jsx(n,{variant:"outline",children:"操作必須ダイアログ"})}),e.jsxs(s,{showCloseButton:!1,onInteractOutside:m=>m.preventDefault(),onEscapeKeyDown:m=>m.preventDefault(),children:[e.jsxs(d,{children:[e.jsx(c,{children:"重要な確認"}),e.jsx(g,{children:"この操作を続行する前に、以下の内容を確認してください。"})]}),e.jsxs(D,{children:[e.jsx(u,{asChild:!0,children:e.jsx(n,{variant:"outline",children:"キャンセル"})}),e.jsx(n,{children:"続行する"})]})]})]})};a.parameters={...a.parameters,docs:{...a.parameters?.docs,source:{originalSource:`{
  render: () => <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">ダイアログを開く</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>ダイアログタイトル</DialogTitle>
          <DialogDescription>
            ダイアログの説明文です。操作に必要な情報を伝えます。
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-secondary-foreground">ここにコンテンツが入ります。</p>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">閉じる</Button>
          </DialogClose>
          <Button>確認</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
}`,...a.parameters?.docs?.source}}};t.parameters={...t.parameters,docs:{...t.parameters?.docs,source:{originalSource:`{
  render: () => <Dialog>
      <DialogTrigger asChild>
        <Button variant="destructive">
          <Trash2 /> 削除
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangle className="size-5 text-destructive" />
            教材を削除しますか？
          </DialogTitle>
          <DialogDescription>
            この操作は取り消せません。「ニューラルネットワーク入門」と関連するすべてのデータが完全に削除されます。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">キャンセル</Button>
          </DialogClose>
          <Button variant="destructive">削除する</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
}`,...t.parameters?.docs?.source}}};r.parameters={...r.parameters,docs:{...r.parameters?.docs,source:{originalSource:`{
  render: () => <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">プロフィールを編集</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>プロフィール編集</DialogTitle>
          <DialogDescription>表示名とメールアドレスを変更できます。</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="name">表示名</Label>
            <Input id="name" defaultValue="田中 太郎" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="email">メールアドレス</Label>
            <Input id="email" type="email" defaultValue="tanaka@example.com" />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">キャンセル</Button>
          </DialogClose>
          <Button>保存</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
}`,...r.parameters?.docs?.source}}};o.parameters={...o.parameters,docs:{...o.parameters?.docs,source:{originalSource:`{
  render: () => <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">操作必須ダイアログ</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false} onInteractOutside={e => e.preventDefault()} onEscapeKeyDown={e => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>重要な確認</DialogTitle>
          <DialogDescription>
            この操作を続行する前に、以下の内容を確認してください。
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">キャンセル</Button>
          </DialogClose>
          <Button>続行する</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
}`,...o.parameters?.docs?.source}}};const U=["Default","DeleteConfirmation","EditForm","ForceAction"];export{a as Default,t as DeleteConfirmation,r as EditForm,o as ForceAction,U as __namedExportsOrder,R as default};
