'use client'
// What a server component cannot hand over: the router, and the components that take a function which runs in the
// browser. A Next.js app has a file like this one.
import type { ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { BrickyardProvider } from '@munero/brickyard/BrickyardProvider'
import { Button } from '@munero/brickyard/Button'
import { CommandPalette } from '@munero/brickyard/CommandPalette'
import { FilterBar } from '@munero/brickyard/FilterBar'
import { Form } from '@munero/brickyard/Form'
import { formSchema } from '@munero/brickyard/formSchema'
import { SaveBar } from '@munero/brickyard/SaveBar'
import { Table } from '@munero/brickyard/Table'
import { TextField } from '@munero/brickyard/TextField'
import { createToasts, ToastRegion } from '@munero/brickyard/Toast'
import { TypedConfirm } from '@munero/brickyard/TypedConfirm'
import { Widget } from '@munero/brickyard/Widget'
import { createWidgetRegistry, defineWidget, WidgetGrid, type PageLayout } from '@munero/brickyard/WidgetGrid'

export function Providers({ children }: { readonly children: ReactNode }) {
  const router = useRouter()
  return <BrickyardProvider navigate={(href) => router.push(href)}>{children}</BrickyardProvider>
}

const toasts = createToasts()
const registry = createWidgetRegistry([
  defineWidget({ id: 'home.tasks', title: 'Tasks', description: 'Open tasks.', defaultSize: { w: 6, h: 2 }, minSize: { w: 3, h: 1 }, maxSize: { w: 12, h: 4 }, render: () => <Widget title="Tasks"><p>4 open</p></Widget> }),
])
/** A schema by hand, as Standard Schema has it: this app installs no validator. */
const order = formSchema<{ reference: string }>({
  '~standard': {
    version: 1,
    vendor: 'home',
    validate: (value) => {
      const { reference } = value as { reference?: string }
      return reference?.startsWith('A-') ? { value: { reference } } : { issues: [{ message: 'Start the reference with A-.', path: ['reference'] }] }
    },
  },
})
const layout: PageLayout = { version: 1, page: 'home', columns: { compact: 4, medium: 8, expanded: 12 }, items: [{ id: 'tasks', type: 'home.tasks', x: 0, y: 0, w: 6, h: 2 }] }

export function InTheBrowser() {
  return (
    <>
      <Button onPress={() => toasts.show({ id: 'sent', title: 'Sent' })} testId="home.send">Send</Button>
      <ToastRegion toasts={toasts} testId="home.messages" />
      <CommandPalette title="Search actions" trigger={<Button testId="home.actions">Actions</Button>} actions={[{ id: 'new', label: 'New order' }]} onAction={() => undefined} testId="home.palette" />
      <Table caption="Ports" columns={[{ key: 'name', header: 'Port', isRowHeader: true, cell: (p) => p.name }]} rows={[{ id: 'nq', name: 'North Quay' }]} rowKey={(p) => p.id} testId="home.ports" />
      <TypedConfirm word="CLEAR" actionLabel="Clear the log" pendingLabel="Clearing…" pending={false} onConfirm={() => undefined} onCancel={() => undefined} testId="home.clear">
        <p>Every line is deleted.</p>
      </TypedConfirm>
      <WidgetGrid layout={layout} defaultLayout={layout} registry={registry} label="Widgets" testId="home.widgets" />
      <FilterBar label="Filter orders" filters={[{ key: 'customer', label: 'Customer' }]} defaultValue={{ customer: ['Ada'] }} resultCount={1} testId="home.filter-orders">
        {(value) => <TextField name="customer" label="Customer" defaultValue={value.customer?.[0] ?? ''} />}
      </FilterBar>
      <Form schema={order} onSubmit={(_data, _event, value) => toasts.show({ id: 'ordered', title: value.reference })} testId="home.new-order">
        <TextField name="reference" label="Reference" />
        <Button type="submit" testId="home.new-order-save">Save order</Button>
      </Form>
      <SaveBar unsaved={['Name']} form="none" onDiscard={() => undefined} testId="home.unsaved" />
    </>
  )
}
