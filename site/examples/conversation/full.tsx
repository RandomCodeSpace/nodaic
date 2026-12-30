import { Composer, Conversation, Message } from '@nodaic/chat';
import { Prose } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './conversation.css';

const runs = Array.from({ length: 8 }, (_, index) => ({
  day: index + 1,
  build: `${String(41 + index)} s`,
  tests: String(312 + index * 4),
  slowest: index % 2 === 0 ? 'Table with 10,000 rows' : 'Dates in all languages',
  place: 'Linux, 4 cores, 16 GB',
}));

export default function Full(): ReactElement {
  const [sent, setSent] = useState<readonly string[]>([]);
  return (
    <div className="example-conversation example-conversation-long">
      <Conversation
        width="full"
        label="Report with a table"
        dock={
          <Composer
            label="Question about the runs"
            placeholder="Ask about a run"
            onSend={(text) => setSent([...sent, text])}
          />
        }
      >
        <Message from="user" author="You">
          Show all runs of the last days.
        </Message>
        <Message from="assistant" author="Assistant">
          <Prose>
            <p>
              All runs were good. The number of tests grew by four each day, and the build needs one second
              more.
            </p>
            <table>
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Build</th>
                  <th>Tests</th>
                  <th>Slowest test</th>
                  <th>Computer</th>
                </tr>
              </thead>
              <tbody>
                {runs.map(({ day, build, tests, slowest, place }) => (
                  <tr key={day}>
                    <td>{day}</td>
                    <td>{build}</td>
                    <td>{tests}</td>
                    <td>{slowest}</td>
                    <td>{place}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Prose>
        </Message>
        {sent.map((text, index) => (
          <Message key={`${String(index)} ${text}`} from="user" author="You" state="sending">
            {text}
          </Message>
        ))}
      </Conversation>
    </div>
  );
}
