import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Rail } from "./components/Rail";

test("the rail links to every section", () => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Rail />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  for (const name of ["Dashboard", "Orgs", "Contacts", "Deals", "Pipeline"]) {
    expect(screen.getByRole("link", { name })).toBeInTheDocument();
  }
});
