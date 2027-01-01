import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, ApiError, type Team } from "@/lib/api";
import { sportArt } from "@/lib/sport-art";
import { SPORT_OPTIONS } from "../../shared/sports";

export function CreateTeamPage() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [sport, setSport] = useState("soccer");
  const [customSport, setCustomSport] = useState("");
  const [ageGroup, setAgeGroup] = useState("U12");
  const [season, setSeason] = useState("2026/27");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const data = await api<{ team: Team }>("/api/teams", {
        method: "POST",
        body: JSON.stringify({ name, sport, customSport, ageGroup, season }),
      });
      navigate(`/teams/${data.team.id}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not create the team.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <Card className="overflow-hidden pt-0">
        <img src={sportArt(sport)} alt="" className="photo-banner h-36 w-full object-cover" />
        <CardHeader>
          <CardTitle>Create a team</CardTitle>
          <CardDescription>
            Name the squad, pick a sport, and set the age group and season. Roster size is unlimited on the free plan.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={(event) => void onSubmit(event)}>
            {error ? (
              <Alert variant="destructive">
                <AlertTitle>Could not create team</AlertTitle>
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
            <div className="space-y-2">
              <Label htmlFor="team-name">Team name</Label>
              <Input id="team-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Riverside United U12" required />
            </div>
            <div className="space-y-2">
              <Label>Sport</Label>
              <Select value={sport} onValueChange={(value) => setSport(String(value ?? "soccer"))}>
                <SelectTrigger className="w-full">
                  <SelectValue>
                    {(value) => SPORT_OPTIONS.find((option) => option.id === value)?.name ?? "Choose a sport"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {SPORT_OPTIONS.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {option.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {sport === "custom" ? (
              <div className="space-y-2">
                <Label htmlFor="custom-sport">Custom sport name</Label>
                <Input id="custom-sport" value={customSport} onChange={(e) => setCustomSport(e.target.value)} required />
              </div>
            ) : null}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="age-group">Age group</Label>
                <Input id="age-group" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="season">Season</Label>
                <Input id="season" value={season} onChange={(e) => setSeason(e.target.value)} required />
              </div>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" disabled={pending}>
                {pending ? "Creating…" : "Create team"}
              </Button>
              <Button type="button" variant="outline" nativeButton={false} render={<Link to="/teams" />}>
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
