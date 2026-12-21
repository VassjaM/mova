import { useId, type InputHTMLAttributes, type ReactNode, type Ref } from 'react'

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'prefix' | 'className' | 'style' | 'id'> {
  label: string
  /** Quiet help text below the field. Replaced by the error while there is one. */
  hint?: string
  error?: string
  /** Static text inside the field, e.g. "@". */
  prefix?: string
  /** Slot at the start of the field, e.g. a search icon. */
  leading?: ReactNode
  /** Slot at the end of the field, e.g. the password visibility toggle (a 48px ghost icon button). */
  trailing?: ReactNode
  /** Safari strong-password rules, e.g. "minlength: 8;" (not part of React's typed attributes). */
  passwordRules?: string
  ref?: Ref<HTMLInputElement>
}

function WarningIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M8 2.5l6 10.5H2L8 2.5z" />
      <path d="M8 6.5v3M8 11.25v.01" />
    </svg>
  )
}

/** Labelled text input (spec 05 §9.1). 17px text keeps iOS from zooming into the field. */
export function TextField({ label, hint, error, prefix, leading, trailing, passwordRules, disabled, ref, ...input }: TextFieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error ?? hint
  const extra = passwordRules ? ({ passwordrules: passwordRules } as object) : undefined

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="type-label text-text-mid">
        {label}
      </label>
      <div
        className={[
          'flex h-14 items-center rounded-m border bg-surface-2 pl-4',
          error ? 'border-danger' : 'border-transparent',
          // Text fields always show the focus ring, also after a tap (decision 2026-12-16)
          'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus',
          trailing ? 'pr-1' : 'pr-4',
          disabled ? 'opacity-40' : '',
        ].join(' ')}
      >
        {leading}
        {prefix ? <span className="type-body-l mr-1 select-none text-text-mid">{prefix}</span> : null}
        <input
          {...input}
          {...extra}
          ref={ref}
          id={id}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          // The wrapper draws the ring, so the input itself shows none
          className="text-input type-body-l h-full min-w-0 flex-1 appearance-none bg-transparent text-text-hi placeholder:text-text-low"
        />
        {trailing}
      </div>
      {message ? (
        <p
          id={messageId}
          data-field-error={error ? '' : undefined}
          className={`type-body-s flex items-start gap-1 ${error ? 'text-danger' : 'text-text-low'}`}
        >
          {error ? (
            <span className="mt-px shrink-0">
              <WarningIcon />
            </span>
          ) : null}
          <span>{message}</span>
        </p>
      ) : null}
    </div>
  )
}
