import { ComponentChildren, CreateState } from './jsx';
import Value from './Value';
import renderElement, { Condition, List } from './renderElement';

function ErrorMessage({ message }: { message: Value<string> }) {
  return <div>Error! {message}</div>;
}

function Section({ children }: { children: ComponentChildren }) {
  return <section>{children}</section>;
}

function NestedComponent({ query, key }: { query: Value<string>, key: string }, createState: CreateState) {
  const title = createState('x');
  const upper = query.computed((query) => query.toUpperCase());
  const repeated = upper.computed((query) => `${query} ${query} ${query}`);
  return <>
    <h1 data-key={key} class="title">{title}</h1>
    <Condition
      if={repeated.computed((value) => value.length)}
      then={<p class="repeated">{repeated}</p>}
    />
  </>;
}

export function Component({}, createState: CreateState) {
  const fullName = createState('J W');
  const search = createState('hi');
  const count = createState(3);
  const date = createState(new Date());
  const isReversed = createState(false);

  const searchDebounced = search.debounce(300, false);

  const store = createState({
    list: [{ name: 'a', count: 2 }, { name: 'b', count: 2 }, { name: 'c', count: 2 }],
    bar: { zim: 'x' },
  })
  const list = store.get('list')
  const listSorted = list.sorted((a, b) => b.count - a.count);

  const results = Value.computed([searchDebounced, count], (search, count) =>
    ({ success: true, data: Array(Math.max(0, count)).fill(undefined).map((_, index) => ({ id: index, name: search })) })
  );

  const resultsSorted = Value.computed([results, isReversed], (results, isReversed) => {
    return isReversed ? results.data.slice(0).reverse() : results.data;
  });

  const firstName = fullName.computed((fullName) => fullName.split(' ')[0]);
  const ratio = Value.computed([search, count], (search, count) => (search.length / count).toFixed(2));

  const resultsLength = results.get('data').get('length');

  return (
    <article>
      <Section>
        <h1>Hello {firstName} how are you?</h1>
        <a href="/foo">Link</a>
      </Section>
      <>
        <input type="text" class="search-box" value={search} events={{ input: search.bind('value') }}/>
        <input type="text" class="search-box" value={search} events={{ input: search.bind('value') }}/>
        <input type="number" class="search-box" value={count} events={{ input: count.bind('value', Number) }}/>

        <form aria-modal={true}>
          <select id="fruit" name="fruit">
            <option value="apple">Apple</option>
            <option value="banana">Banana</option>
            <option value="cabbage">Cabbage</option>
          </select>
          <input type="checkbox" events={{ input: isReversed.bind('checked') }}/>

          <input type="checkbox" checked={isReversed}events={{ input: isReversed.bind('checked') }}/>
          <div>{isReversed}</div>
          <input type="datetime-local" events={{ input: date.bind('value', (value) => new Date(value)) }}/>

          <textarea style="display: block;" value={search} events={{ input: search.bind('value') }}></textarea>
          <button formaction="/submit" formmethod="get">Submit</button>
        </form>
      </>
      <p>{date.computed((date) => date.toString())}</p>
      <NestedComponent key={"0"} query={searchDebounced} />

      <Condition
        if={search.get('length')}
        then={() => (
          <>
            <h3>Search:</h3>
            <Condition
              if={count}
              then={() => (
                <>
                  <div data-count={resultsLength}>
                    Found {resultsLength} results for {search}
                    <pre>Ratio: {ratio}</pre>
                  </div>
                  <List data={resultsSorted} itemKey={'id'} each={(item) => {
                    const count = createState(0);
                    const username = fullName.computed((fullName) => fullName.toLowerCase());
                    return <>
                      <h3>Item! {item.get('id')}</h3>
                      <div class="item">
                        <span>{item.get('name')} owned by {username}#{item.get('id')}  - </span>
                        <b>{count} </b>
                        <button events={{ click: () => count.change(count.extract() + 1)}}>Increment</button>
                      </div>
                    </>;
                  }} />
                </>
              )}
              else={() => <ErrorMessage message={fullName}/>}
            />
          </>
        )}
        else={() => <div>Enter a query</div>}
      />
      <List data={listSorted} itemKey={'id'} each={(item) => {
        const name = item.get('name');
        const count = item.get('count');
        const list = count.computed((count) => Array(Math.max(count, 0)).fill(undefined).map((_, index) => index));
        return <>
          <h4>Number: {name}</h4>
          <p>
            <button events={{ click: () => count.change(count.extract() + 1)}}>Increment {name}</button>
            <button events={{ click: () => count.change(count.extract() - 1)}}>Decrement {name}</button>
          </p>
          <div>{name}: <input type="number" value={count} events={{ change: count.bind('value', Number)}}/></div>
          <List data={list} itemKey={'id'} each={(item) => <span>{item.computed((i) => i + 1)} </span>} />
        </>;
      }} />
      <div><cite>fin.</cite></div>
    </article>
  );
}

renderElement(<Component/>, document.body);
