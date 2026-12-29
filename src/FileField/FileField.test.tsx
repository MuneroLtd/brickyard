import { act, render, screen, within } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../Button/Button'
import { FieldGroup } from '../FieldGroup/FieldGroup'
import { Form } from '../Form/Form'
import { setupUser } from '../test-kit'
import { expectNoAxeViolations } from '../test/a11y'
import { FileField, type FileFieldFile, type FileFieldProps } from './FileField'

const field = () => screen.getByTestId('order.invoice')
const picker = () => screen.getByTestId('order.invoice.picker')
const choose = () => screen.getByTestId('order.invoice.choose')
const files = () => screen.queryAllByTestId('order.invoice.file')
const names = () => screen.queryAllByTestId('order.invoice.name').map((el) => el.textContent)
const said = () => screen.getByTestId('order.invoice.status')

/** A file of a size, without its bytes. */
function file(name: string, type = '', size = 2048): File {
  const made = new File(['x'], name, { type })
  Object.defineProperty(made, 'size', { value: size })
  return made
}
const PDF = 'application/pdf'

/** Chooses files as a person does; the picker shows every file, whatever `accept` says, as a phone's may. */
const setup = () => setupUser({ applyAccept: false })

function Invoice(props: Partial<FileFieldProps>) {
  return <FileField label="Invoice" testId="order.invoice" {...props} />
}

describe('FileField', () => {
  it('a button named by its words and the label, with the hint and the limits read before choosing; passes axe', async () => {
    render(<Invoice description="The one the supplier sent." accept={['.pdf', '.png', 'image/webp']} maxSizeBytes={5 * 1024 * 1024} />)
    expect(screen.getByRole('button', { name: 'Choose a file Invoice' })).toBe(choose())
    expect(screen.getByTestId('order.invoice.limits')).toHaveTextContent('PDF, PNG or WEBP. Up to 5 MB.')
    expect(choose()).toHaveAccessibleDescription('The one the supplier sent. PDF, PNG or WEBP. Up to 5 MB.')
    expect(picker()).toHaveAttribute('accept', '.pdf,.png,image/webp')
    expect(picker()).not.toHaveAttribute('multiple')
    expect(field()).toHaveAttribute('data-state', 'idle')
    await expectNoAxeViolations()
  })

  it('with nothing to say about limits it says nothing; the app can write its own', () => {
    const { rerender } = render(<Invoice />)
    expect(screen.queryByTestId('order.invoice.limits')).toBeNull()
    rerender(<Invoice accept={['image/*']} allowsMultiple maxSizeBytes={1536} />)
    expect(screen.getByTestId('order.invoice.limits')).toHaveTextContent('Images. Up to 1.5 kB each.')
    expect(screen.getByRole('button', { name: 'Choose files Invoice' })).toBeInTheDocument()
    rerender(<Invoice accept={['.pdf']} limitsText="Nur PDF." />)
    expect(screen.getByTestId('order.invoice.limits')).toHaveTextContent('Nur PDF.')
  })

  describe('choosing', () => {
    it('shows the file with its size, and says so; one more replaces it', async () => {
      const user = setup()
      const onSelect = vi.fn()
      render(<Invoice onSelect={onSelect} />)
      const march = file('march.pdf', PDF)
      await user.upload(picker(), march)
      expect(onSelect).toHaveBeenCalledExactlyOnceWith([march])
      expect(names()).toEqual(['march.pdf'])
      expect(files()[0]).toHaveTextContent('2 kB')
      expect(said()).toHaveAttribute('role', 'status')
      expect(said()).toHaveTextContent('Added: march.pdf.')
      await user.upload(picker(), file('april.pdf', PDF))
      expect(names()).toEqual(['april.pdf'])
      await user.upload(picker(), file('a-name-with-one-veryveryveryveryverylongword.pdf', PDF, 2))
      expect(files()[0]).toHaveTextContent('2 bytes')
      // A name that is only heard makes no room for itself.
      expect(screen.getByTestId('order.invoice.remove').className).not.toMatch(/longWord/)
      await expectNoAxeViolations()
    })

    it('allowsMultiple: adds to the ones there', async () => {
      const user = setup()
      render(<Invoice allowsMultiple />)
      await user.upload(picker(), [file('a.pdf'), file('b.pdf')])
      await user.upload(picker(), file('c.pdf'))
      expect(names()).toEqual(['a.pdf', 'b.pdf', 'c.pdf'])
    })

    it('the button opens the picker', async () => {
      const user = setup()
      render(<Invoice />)
      const opened = vi.spyOn(HTMLInputElement.prototype, 'click')
      await user.click(choose())
      expect(opened.mock.contexts).toEqual([picker()])
      opened.mockRestore()
    })
  })

  describe('a refused file is named with its reason', () => {
    it('wrong kind and too large: the good ones are taken, each other one says why, beside the button and aloud', async () => {
      const user = setup()
      const onSelect = vi.fn()
      render(<Invoice allowsMultiple accept={['.pdf']} maxSizeBytes={4096} onSelect={onSelect} />)
      await user.upload(picker(), [file('good.pdf', PDF), file('photo.png', 'image/png'), file('big.PDF', PDF, 9000)])
      expect(names()).toEqual(['good.pdf'])
      expect(onSelect.mock.calls[0]?.[0]).toHaveLength(1)
      const refused = screen.getAllByTestId('order.invoice.refused')
      expect(refused.map((el) => el.textContent)).toEqual(['photo.png: This kind of file is not accepted.', 'big.PDF: This file is larger than 4 kB.'])
      expect(choose()).toHaveAccessibleDescription(/photo\.png: This kind of file is not accepted\./)
      expect(said()).toHaveTextContent('Added: good.pdf. photo.png: This kind of file is not accepted. big.PDF: This file is larger than 4 kB.')
      expect(field()).toHaveAttribute('data-state', 'error')
      await expectNoAxeViolations()
      // The next choice answers it.
      await user.upload(picker(), file('b.pdf', PDF))
      expect(screen.queryByTestId('order.invoice.refused')).toBeNull()
      expect(field()).toHaveAttribute('data-state', 'idle')
    })

    it('all refused: nothing is taken, the file chosen before stays, and onSelect is not called', async () => {
      const user = setup()
      const onSelect = vi.fn()
      render(<Invoice accept={['.pdf']} onSelect={onSelect} messages={{ wrongKind: 'Nur PDF.' }} />)
      await user.upload(picker(), file('a.pdf', PDF))
      await user.upload(picker(), file('b.png', 'image/png'))
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(names()).toEqual(['a.pdf'])
      expect(screen.getByTestId('order.invoice.refused')).toHaveTextContent('b.png: Nur PDF.')
    })

    it('kinds: an extension in any case, a type, a family of types; one the browser cannot name is left to the server', async () => {
      const user = setup()
      const { unmount } = render(<Invoice allowsMultiple accept={['image/*', 'text/csv']} />)
      await user.upload(picker(), [file('a.png', 'image/png'), file('b.csv', 'text/csv'), file('c.pdf', PDF), file('d.md', '')])
      expect(names()).toEqual(['a.png', 'b.csv', 'd.md'])
      unmount()
      render(<Invoice allowsMultiple accept={['.csv']} />)
      await user.upload(picker(), [file('A.CSV'), file('csv')])
      expect(names()).toEqual(['A.CSV'])
    })

    it('kinds: with an extension among them, the name settles a file the browser cannot name', async () => {
      const user = setup()
      render(<Invoice allowsMultiple accept={['.pdf', PDF]} />)
      await user.upload(picker(), [file('run.exe'), file('a.pdf'), file('scan', PDF)])
      expect(names()).toEqual(['a.pdf', 'scan'])
      expect(screen.getAllByTestId('order.invoice.refused')).toHaveLength(1)
    })
  })

  describe('removing', () => {
    it('the button names its file; focus goes to the next file, then Choose, and it is announced', async () => {
      const user = setup()
      const onRemove = vi.fn()
      render(<Invoice allowsMultiple onRemove={onRemove} />)
      await user.upload(picker(), [file('a.pdf'), file('b.pdf'), file('c.pdf')])
      await user.click(screen.getByRole('button', { name: 'Remove b.pdf' }))
      expect(names()).toEqual(['a.pdf', 'c.pdf'])
      expect(onRemove).toHaveBeenCalledTimes(1)
      expect(said()).toHaveTextContent('Removed: b.pdf.')
      expect(screen.getByRole('button', { name: 'Remove c.pdf' })).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(names()).toEqual(['a.pdf'])
      expect(choose()).toHaveFocus()
    })

    it('a file the app takes away later: focus moves then, and never from where the person has gone', async () => {
      const user = setup()
      const two: FileFieldFile[] = [
        { id: '1', name: 'a.pdf', sizeBytes: 1 },
        { id: '2', name: 'b.pdf', sizeBytes: 1 },
      ]
      const onRemove = vi.fn()
      const page = (shown: FileFieldFile[]) => (
        <>
          <Invoice files={shown} onRemove={onRemove} />
          <button type="button">Elsewhere</button>
        </>
      )
      const { rerender } = render(page(two))
      await user.click(screen.getByRole('button', { name: 'Remove a.pdf' }))
      expect(onRemove).toHaveBeenCalledExactlyOnceWith('1')
      expect(files()).toHaveLength(2)
      rerender(page(two.slice(1)))
      expect(screen.getByRole('button', { name: 'Remove b.pdf' })).toHaveFocus()
      await user.keyboard('{Enter}')
      await user.click(screen.getByRole('button', { name: 'Elsewhere' }))
      rerender(page([]))
      expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus()
    })
  })

  describe('files: the app uploads', () => {
    const row = (progress?: number, error?: string): FileFieldFile[] => [{ id: 'f1', name: 'a.pdf', sizeBytes: 2048, ...(progress === undefined ? {} : { progress }), ...(error ? { error } : {}) }]

    it('each file and the field say how far they are; the end of one is announced, its progress is not', async () => {
      const { rerender } = render(<Invoice files={row(0)} />)
      expect(files()[0]).toHaveAttribute('data-key', 'f1')
      expect(files()[0]).toHaveAttribute('data-state', 'pending')
      expect(field()).toHaveAttribute('data-state', 'pending')
      rerender(<Invoice files={row(42)} />)
      expect(within(files()[0] as HTMLElement).getByRole('progressbar', { name: 'Uploading' })).toHaveAttribute('aria-valuenow', '42')
      expect(said()).toBeEmptyDOMElement()
      await expectNoAxeViolations()
      rerender(<Invoice files={row(100)} />)
      expect(files()[0]).toHaveAttribute('data-state', 'success')
      expect(files()[0]).toHaveTextContent('Uploaded')
      expect(field()).toHaveAttribute('data-state', 'success')
      expect(said()).toHaveTextContent('a.pdf: Uploaded')
      rerender(<Invoice files={row(60, 'The connection was lost.')} />)
      expect(files()[0]).toHaveAttribute('data-state', 'error')
      expect(files()[0]).toHaveTextContent('The connection was lost.')
      expect(screen.queryByRole('progressbar')).toBeNull()
      expect(field()).toHaveAttribute('data-state', 'error')
      expect(said()).toHaveTextContent('a.pdf: The connection was lost.')
      await expectNoAxeViolations()
    })

    it('shows only what the app keeps', async () => {
      const user = setup()
      const onSelect = vi.fn()
      function Page() {
        const [kept, setKept] = useState<FileFieldFile[]>([])
        return (
          <Invoice
            allowsMultiple
            files={kept}
            onSelect={(chosen) => {
              onSelect(chosen)
              setKept(chosen.slice(0, 1).map((one) => ({ id: 'one', name: one.name, sizeBytes: one.size })))
            }}
            onRemove={() => setKept([])}
          />
        )
      }
      render(<Page />)
      await user.upload(picker(), [file('a.pdf'), file('b.pdf')])
      expect(onSelect.mock.calls[0]?.[0]).toHaveLength(2)
      expect(names()).toEqual(['a.pdf'])
    })
  })

  describe('in a form', () => {
    afterEach(() => vi.unstubAllGlobals())

    /** jsdom has no DataTransfer, and refuses a list of files that is not its own. */
    function stubDataTransfer() {
      vi.stubGlobal(
        'DataTransfer',
        class {
          readonly files: File[] = []
          readonly items = { add: (one: File) => this.files.push(one) }
        },
      )
      const set = vi.fn()
      Object.defineProperty(HTMLInputElement.prototype, 'files', { configurable: true, get: () => null, set })
      return set
    }

    it('the chosen files are put in an input of that name, less the ones removed', async () => {
      const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files') as PropertyDescriptor
      const user = setup()
      const { container } = render(<Invoice name="invoice" allowsMultiple />)
      const sent = container.querySelector('input[name=invoice]') as HTMLInputElement
      expect(sent).toHaveAttribute('type', 'file')
      expect(sent).not.toBe(picker())
      const set = stubDataTransfer()
      try {
        await user.upload(picker(), [file('a.pdf'), file('b.pdf')])
        expect((set.mock.lastCall?.[0] as File[]).map((one) => one.name)).toEqual(['a.pdf', 'b.pdf'])
        expect(set.mock.contexts.at(-1)).toBe(sent)
        await user.click(screen.getByRole('button', { name: 'Remove a.pdf' }))
        expect((set.mock.lastCall?.[0] as File[]).map((one) => one.name)).toEqual(['b.pdf'])
      } finally {
        Object.defineProperty(HTMLInputElement.prototype, 'files', native)
      }
    })

    it('required: none is refused in words, the summary leads to the button, and one is enough', async () => {
      const user = setup()
      const onSubmit = vi.fn()
      render(
        <Form onSubmit={onSubmit}>
          <Invoice name="invoice" isRequired errorMessage="Choose the invoice." />
          <Button type="submit">Send</Button>
        </Form>,
      )
      await user.click(screen.getByRole('button', { name: 'Send' }))
      expect(onSubmit).not.toHaveBeenCalled()
      expect(screen.getByTestId('order.invoice.error')).toHaveTextContent('Choose the invoice.')
      expect(choose()).toHaveAccessibleDescription(/Choose the invoice\./)
      await user.click(screen.getByRole('link', { name: 'Choose the invoice.' }))
      expect(choose()).toHaveFocus()
      await user.upload(picker(), file('a.pdf'))
      expect(screen.queryByTestId('order.invoice.error')).toBeNull()
      expect(field()).toHaveAttribute('data-state', 'idle')
      await user.click(screen.getByRole('button', { name: 'Send' }))
      expect(onSubmit).toHaveBeenCalledTimes(1)
    })

    it("a server's error by name shows under it", () => {
      render(
        <Form validationErrors={{ invoice: 'The file could not be read.' }}>
          <Invoice name="invoice" />
        </Form>,
      )
      expect(screen.getByTestId('order.invoice.error')).toHaveTextContent('The file could not be read.')
    })

    it('outside its form, joined to it by `form`: the form checks it and resets it', async () => {
      const user = setup()
      const onSubmit = vi.fn((e: React.FormEvent<HTMLFormElement>) => e.preventDefault())
      render(
        <>
          <form id="order" onSubmit={onSubmit}>
            <button type="submit">Send</button>
            <button type="reset">Undo</button>
          </form>
          <Invoice form="order" name="invoice" isRequired />
        </>,
      )
      await user.click(screen.getByRole('button', { name: 'Send' }))
      expect(onSubmit).not.toHaveBeenCalled()
      await user.upload(picker(), file('a.pdf'))
      await user.click(screen.getByRole('button', { name: 'Send' }))
      expect(onSubmit).toHaveBeenCalledTimes(1)
      await user.click(screen.getByRole('button', { name: 'Undo' }))
      expect(files()).toHaveLength(0)
    })

    it('a reset takes the files away', async () => {
      const user = setup()
      render(
        <form>
          <Invoice name="invoice" />
          <button type="reset">Undo</button>
        </form>,
      )
      await user.upload(picker(), file('a.pdf'))
      await user.click(screen.getByRole('button', { name: 'Undo' }))
      expect(files()).toHaveLength(0)
    })
  })

  it('a click on the label goes to the button', async () => {
    const user = setup()
    render(<Invoice />)
    await user.click(screen.getByTestId('order.invoice.label'))
    expect(choose()).toHaveFocus()
  })

  it('read-only shows its files with no buttons; disabled says so, also in a disabled FieldGroup', async () => {
    const one: FileFieldFile[] = [{ id: '1', name: 'a.pdf', sizeBytes: 1 }]
    const { rerender } = render(<Invoice files={one} isReadOnly />)
    expect(names()).toEqual(['a.pdf'])
    expect(screen.queryByRole('button')).toBeNull()
    expect(field()).toHaveAttribute('data-readonly')
    await expectNoAxeViolations()
    rerender(<Invoice files={one} isDisabled />)
    expect(field()).toHaveAttribute('data-state', 'disabled')
    expect(choose()).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Remove a.pdf' })).toBeNull()
    rerender(
      <FieldGroup label="Order" isDisabled>
        <Invoice name="invoice" />
      </FieldGroup>,
    )
    expect(field()).toHaveAttribute('data-state', 'disabled')
    expect(choose()).toBeDisabled()
  })

  it('a file name is in no id and no attribute', async () => {
    const user = setup()
    render(<Invoice allowsMultiple accept={['.pdf']} name="invoice" />)
    await user.upload(picker(), [file('qzjx.pdf', PDF), file('qzjx.png', 'image/png')])
    for (const el of document.querySelectorAll('*')) for (const { value } of el.attributes) expect(value).not.toContain('qzjx')
  })

  it('its words can be replaced; (optional) marks a field that is not required', async () => {
    const user = setup()
    render(<Invoice chooseLabel="Datei wählen" removeLabel="Entfernen" addedLabel="Neu" removedLabel="Weg" markOptional />)
    expect(screen.getByTestId('order.invoice.label')).toHaveTextContent('Invoice (optional)')
    expect(choose()).toHaveTextContent('Datei wählen')
    await user.upload(picker(), file('a.pdf'))
    expect(said()).toHaveTextContent('Neu: a.pdf.')
    await user.click(screen.getByRole('button', { name: 'Entfernen a.pdf' }))
    expect(said()).toHaveTextContent('Weg: a.pdf.')
  })

  it('the server draws it, and the ref is the button', async () => {
    expect(renderToString(<Invoice name="invoice" />)).toContain('Choose a file')
    let node: HTMLButtonElement | null = null
    render(
      <Invoice
        buttonRef={(el) => {
          node = el
        }}
      />,
    )
    await act(async () => {})
    expect(node).toBe(choose())
  })
})
