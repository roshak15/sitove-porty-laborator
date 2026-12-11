import { useEffect, useState } from 'react'
import type { PortDefinition } from '../types/port'
import { AlertIcon, ArrowRightIcon, CheckIcon } from './Icons'

interface MiniQuizPanelProps {
  port: PortDefinition
  isSolved: boolean
  hasNextUnsolved: boolean
  onMarkSolved: (portId: string) => void
  onSelectNextUnsolved: () => void
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D', 'E']

export function MiniQuizPanel({
  port,
  isSolved,
  hasNextUnsolved,
  onMarkSolved,
  onSelectNextUnsolved,
}: MiniQuizPanelProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

  useEffect(() => {
    setSelectedIndex(null)
  }, [port.id])

  const { quiz } = port
  const isAnsweredCorrect = selectedIndex === quiz.correctIndex
  const isAnsweredWrong = selectedIndex !== null && selectedIndex !== quiz.correctIndex

  const handleChoose = (index: number) => {
    setSelectedIndex(index)
    if (index === quiz.correctIndex) {
      onMarkSolved(port.id)
    }
  }

  return (
    <div className="quiz-layout">
      <div className="quiz-header-row">
        <h3 className="sim-section-heading">Ověřovací úkol pro port {port.port}</h3>
        {isSolved && (
          <span className="port-solved-badge">
            <CheckIcon size={13} />
            <span>Port procvičen</span>
          </span>
        )}
      </div>

      <p className="quiz-prompt">{quiz.prompt}</p>

      <div className="quiz-options" role="group" aria-label="Možnosti odpovědi">
        {quiz.options.map((option, index) => {
          const isSelected = selectedIndex === index
          const isCorrectChoice = index === quiz.correctIndex
          let stateClass = ''
          if (isSelected && isCorrectChoice) stateClass = ' is-correct'
          else if (isSelected && !isCorrectChoice) stateClass = ' is-wrong'

          return (
            <button
              key={`${port.id}-opt-${index}`}
              type="button"
              className={`quiz-option-btn${stateClass}`}
              aria-pressed={isSelected}
              onClick={() => handleChoose(index)}
            >
              <span className="quiz-option-letter">{OPTION_LETTERS[index] ?? index + 1}</span>
              <span className="quiz-option-text">{option}</span>
            </button>
          )
        })}
      </div>

      {isAnsweredCorrect && (
        <div className="quiz-feedback quiz-feedback--correct" role="status" aria-live="polite">
          <div className="quiz-feedback-head">
            <CheckIcon size={18} />
            <strong>Správně!</strong>
          </div>
          <p className="quiz-feedback-explanation">{quiz.explanation}</p>
          {hasNextUnsolved && (
            <div className="quiz-next-wrap">
              <button
                type="button"
                className="btn-compact btn-compact--accent"
                onClick={onSelectNextUnsolved}
              >
                <span>Další nevyřešený port</span>
                <ArrowRightIcon size={15} />
              </button>
            </div>
          )}
        </div>
      )}

      {isAnsweredWrong && (
        <div className="quiz-feedback quiz-feedback--wrong" role="status" aria-live="polite">
          <div className="quiz-feedback-head">
            <AlertIcon size={18} />
            <strong>Zkuste to ještě promyslet</strong>
          </div>
          <p className="quiz-feedback-explanation">
            Tahle možnost ještě nesedí. Podívejte se do záložky <em>Odposlech sítě</em> nebo{' '}
            <em>Krokování komunikace</em> a vyberte jinou odpověď.
          </p>
        </div>
      )}
    </div>
  )
}
